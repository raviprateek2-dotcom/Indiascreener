import { getVercelOidcToken } from "@vercel/oidc";

export function usesTrustedPreviewApi() {
  return (
    process.env.VERCEL_ENV === "preview" &&
    process.env.INDISCREENER_TRUSTED_PREVIEW === "1"
  );
}

export function trustedPreviewApiOrigin(configured: string) {
  const url = new URL(configured);
  return url.protocol === "https:" && !url.username && !url.password
    ? url.origin
    : null;
}

export async function trustedPreviewApiHeaders() {
  return new Headers({
    "x-vercel-trusted-oidc-idp-token": await getVercelOidcToken(),
  });
}
