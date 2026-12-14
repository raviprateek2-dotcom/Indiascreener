import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import type { Express } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { hashMcpToken, type McpPrincipal } from '../domain/mcpPolicy.js';

const scope = 'mcp:read';
const discoveryPath = '/.well-known/oauth-protected-resource';
const issuerDiscoveryPath = '/.well-known/oauth-authorization-server';

const Links = z.record(z.string().regex(/^user_[A-Za-z0-9]+$/), z.int().positive().max(2_147_483_647));
const ProviderMetadata = z.object({
  issuer: z.string(),
  jwks_uri: z.string(),
  authorization_endpoint: z.string(),
  token_endpoint: z.string(),
  code_challenge_methods_supported: z.array(z.string()),
  client_id_metadata_document_supported: z.literal(true),
}).passthrough();

function httpsUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash) {
    throw new Error('Invalid MCP OAuth URL');
  }
  return url;
}

function createPreviewOAuth() {
  if (process.env.VERCEL_ENV !== 'preview' || process.env.MCP_OAUTH_ENABLED !== '1') return;
  const issuer = httpsUrl(process.env.MCP_WORKOS_ISSUER ?? '');
  const resource = httpsUrl(process.env.MCP_OAUTH_RESOURCE ?? '');
  if (!/^[a-z0-9-]+\.authkit\.app$/.test(issuer.hostname) || issuer.pathname !== '/' || resource.pathname !== '/mcp') {
    throw new Error('Invalid Preview issuer or MCP resource');
  }
  const links = new Map(Object.entries(Links.parse(JSON.parse(process.env.MCP_OAUTH_LINKS ?? '{}'))));
  if (!links.size) throw new Error('Preview OAuth requires an explicit test-account link');
  const jwksUrl = new URL('/oauth2/jwks', issuer);
  const keys = createRemoteJWKSet(jwksUrl, { timeoutDuration: 3500 });

  return {
    resource: resource.href,
    issuer: issuer.origin,
    metadataUrl: new URL(discoveryPath + resource.pathname, resource).href,
    async authorizationServerMetadata() {
      const response = await fetch(new URL(issuerDiscoveryPath, issuer), {
        redirect: 'error',
        signal: AbortSignal.timeout(3500),
      });
      if (!response.ok) throw new Error('Issuer metadata unavailable');
      const metadata = ProviderMetadata.parse(await response.json());
      if (metadata.issuer !== issuer.origin || metadata.jwks_uri !== jwksUrl.href ||
          httpsUrl(metadata.authorization_endpoint).origin !== issuer.origin ||
          httpsUrl(metadata.token_endpoint).origin !== issuer.origin ||
          !metadata.code_challenge_methods_supported.includes('S256')) {
        throw new Error('Issuer metadata does not match the Preview configuration');
      }
      return metadata;
    },
    async authenticate(token: string): Promise<
      { state: 'accepted'; principal: McpPrincipal; clientId: string } |
      { state: 'invalid' | 'insufficient_scope' }
    > {
      const payload = await jwtVerify(token, keys, {
        issuer: issuer.origin,
        audience: resource.href,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'exp', 'iat', 'sid', 'client_id'],
        maxTokenAge: '10 minutes',
        clockTolerance: 5,
      }).then(verified => verified.payload, error => {
        if (error instanceof errors.JOSEError &&
            ['ERR_JWT_EXPIRED', 'ERR_JWT_CLAIM_VALIDATION_FAILED', 'ERR_JWT_INVALID',
              'ERR_JWS_INVALID', 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
              'ERR_JOSE_ALG_NOT_ALLOWED', 'ERR_JWKS_NO_MATCHING_KEY'].includes(error.code)) return null;
        throw error;
      });
      if (!payload || payload.sub_profile === 'ai_agent' || typeof payload.sid !== 'string' || !payload.sid ||
          typeof payload.client_id !== 'string' || !payload.client_id) return { state: 'invalid' };
      const userId = links.get(payload.sub ?? '');
      if (!userId) return { state: 'invalid' };
      if (typeof payload.scope !== 'string' || !payload.scope.split(' ').includes(scope)) {
        return { state: 'insufficient_scope' };
      }
      const { rows } = await pool.query<{ id: number; tier: string }>('SELECT id, tier FROM users WHERE id = $1', [userId]);
      const user = rows[0];
      if (!user) return { state: 'invalid' };
      const clientId = payload.client_id;
      const id = 'oauth:' + hashMcpToken(JSON.stringify([issuer.origin, user.id, clientId]));
      return { state: 'accepted', principal: { id, userId: user.id, tier: user.tier }, clientId };
    },
  };
}

export type PreviewMcpOAuth = ReturnType<typeof createPreviewOAuth>;

export function mountPreviewMcpOAuth(app: Express): PreviewMcpOAuth {
  const oauth = createPreviewOAuth();
  if (!oauth) return;
  app.get([discoveryPath, discoveryPath + '/mcp'], (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60').json({
      resource: oauth.resource,
      authorization_servers: [oauth.issuer],
      scopes_supported: [scope],
      bearer_methods_supported: ['header'],
    });
  });
  app.get(issuerDiscoveryPath, async (_req, res) => {
    try {
      res.set('Cache-Control', 'public, max-age=60').json(await oauth.authorizationServerMetadata());
    } catch {
      res.set('Cache-Control', 'no-store').status(503).json({ error: 'Authorization server metadata is unavailable.' });
    }
  });
  return oauth;
}
