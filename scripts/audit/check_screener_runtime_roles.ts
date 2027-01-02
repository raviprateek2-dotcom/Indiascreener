/** Read-only gate; passed URLs and passwords are never printed or written. */
import pg from "pg";
import {
  attestRuntimeRole,
  type RuntimeRole,
} from "../../src/screener/db/runtimeRoleAttestation.js";

const credentials: ReadonlyArray<[RuntimeRole, string]> = [
  ["indiscreener_app", "DATABASE_URL"],
  ["indiscreener_maintenance", "MAINTENANCE_DATABASE_URL"],
  ["indiscreener_watchdog", "FRESHNESS_DATABASE_URL"],
];

function normalizedEndpoint(host: string) {
  // Neon pooled and direct hostnames have the same endpoint ID. Do not accept
  // different branches (or a different domain) merely because they share a DB.
  return host.toLowerCase().replace(/^([^.]+)-pooler\./, "$1.");
}

async function main() {
  const args = process.argv.slice(2);
  if (
    args.length !== 4 ||
    args[0] !== "--expect-host" ||
    args[2] !== "--expect-database" ||
    !args[1] ||
    !args[3]
  ) {
    throw new Error(
      "Usage: npm run screener:verify-runtime-roles -- --expect-host <approved direct host> --expect-database <database>",
    );
  }
  const expectedHost = normalizedEndpoint(args[1]);
  const expectedDatabase = args[3];
  if (!/^[a-z0-9.-]+$/.test(expectedHost))
    throw new Error("Invalid expected database host");
  // Validate every target before connecting to any database.
  const targets = credentials.map(([role, env]) => {
    const raw = process.env[env]?.trim();
    let url: URL;
    try {
      url = new URL(raw ?? "");
    } catch {
      throw new Error(`${env} is missing or malformed`);
    }
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      normalizedEndpoint(url.hostname) !== expectedHost ||
      decodeURIComponent(url.pathname.slice(1)) !== expectedDatabase
    ) {
      throw new Error(`${env} does not match the approved database target`);
    }
    return { role, env, raw: raw! };
  });
  for (const { role, env, raw } of targets) {
    let client: pg.Client | undefined;
    try {
      client = new pg.Client({
        connectionString: raw,
        connectionTimeoutMillis: 5_000,
        statement_timeout: 5_000,
      });
      await client.connect();
      await attestRuntimeRole(client, role, expectedDatabase);
      console.log(`PASS ${env}: restricted identity and privilege checks`);
    } catch {
      throw new Error(
        `${env}: connection or restricted-role verification failed`,
      );
    } finally {
      await client?.end().catch(() => {});
    }
  }
  console.log(
    "PASS: all three separate runtime identities; no data or schema changes.",
  );
}

main().catch((error) => {
  // Error text is controlled by this CLI; no pg connection errors are forwarded.
  console.error(
    error instanceof Error
      ? error.message
      : "Restricted role verification failed",
  );
  process.exitCode = 1;
});
