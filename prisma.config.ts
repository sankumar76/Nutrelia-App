import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma 7 does not read .env files. Load the local one the same way Next.js does, so
// `prisma migrate dev` works from a fresh clone. Variables already set (CI, Vercel) win.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/** An unset or empty variable (a copied but unfilled .env line) counts as absent. */
function optionalEnv(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === "" ? undefined : value;
}

// Migrations and the seed always use the direct (unpooled) connection: advisory locks and
// multi-statement transactions do not survive a pooler (ADR-001). The runtime client uses the
// pooled DATABASE_URL through the pg adapter in src/server/db.ts. Both URLs are optional here so
// that `prisma generate` (build, CI) works without a database.
const url = optionalEnv("DATABASE_URL_UNPOOLED");
// Only the drift check (`npm run db:drift`) needs a shadow database. It must be a separate,
// disposable database: Prisma wipes it.
const shadowDatabaseUrl = optionalEnv("SHADOW_DATABASE_URL");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // Prisma 7 reads the seed command here, not from package.json (the story text predates it).
    seed: "node prisma/seed/index.ts",
  },
  datasource: {
    ...(url === undefined ? {} : { url }),
    ...(shadowDatabaseUrl === undefined ? {} : { shadowDatabaseUrl }),
  },
});
