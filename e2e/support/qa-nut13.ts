import { createServer } from "node:net";
import { Prisma, type PrismaClient } from "../../src/generated/prisma/client";
import { createMigratedDatabase, type TestDatabase } from "../../tests/integration/setup";
import { startServer, type RunningServer, type ServerEnv } from "./next-server";

// QA helpers for the NUT-13 acceptance specs. Every spec file owns a throwaway database and its own
// `next start` processes on free ports, so nothing here shares state with the developer's specs or
// with another browser project running at the same time.

export interface OutboxRow {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly createdAt?: Date;
}

export const FAKE_KEY = ["FAKE", "KEY", "NOT", "REAL", "0000"].join("_");
export const FROM = "Nutrelia <noreply@example.test>";

/** A port nothing is listening on right now. */
export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      probe.close(() => {
        resolve(port);
      });
    });
  });
}

export interface Scratch {
  readonly database: TestDatabase;
  readonly db: PrismaClient;
  readonly url: string;
  clear(): Promise<void>;
  seed(rows: readonly OutboxRow[]): Promise<void>;
  /** `count` rows from SQL, newest has the highest number: `m1` is the oldest. */
  bulk(count: number): Promise<void>;
  /** Starts `next start` against this database. */
  server(env: ServerEnv): Promise<RunningServer>;
  drop(): Promise<void>;
}

export async function createScratch(): Promise<Scratch> {
  const database = await createMigratedDatabase();
  const { db, url } = database;
  const servers: RunningServer[] = [];
  return {
    database,
    db,
    url,
    clear: async () => {
      await db.$executeRaw(Prisma.sql`TRUNCATE TABLE email_outbox RESTART IDENTITY`);
    },
    seed: async (rows) => {
      for (const row of rows) {
        await db.emailOutbox.create({
          data: {
            toAddress: row.to,
            subject: row.subject,
            bodyText: row.text,
            ...(row.createdAt === undefined ? {} : { createdAt: row.createdAt }),
          },
        });
      }
    },
    bulk: async (count) => {
      await db.$executeRaw(
        Prisma.sql`INSERT INTO email_outbox (to_address, subject, body_text, created_at)
                   SELECT 'bulk@example.test', 'm' || g, 'body ' || g,
                          timestamptz '2026-01-01 00:00:00+00' + g * interval '1 second'
                   FROM generate_series(1, ${count}) g`,
      );
    },
    server: async (env) => {
      const started = await startServer(await freePort(), {
        DATABASE_URL: url,
        DATABASE_URL_UNPOOLED: url,
        ...env,
      });
      // The helper's stop() waits for an 'exit' event, which never comes a second time for a child
      // that was already killed; wrap it so a spec and the final clean-up can both call it.
      let stopped: Promise<void> | undefined;
      const server: RunningServer = {
        baseURL: started.baseURL,
        stop: () => (stopped ??= started.stop()),
      };
      servers.push(server);
      return server;
    },
    drop: async () => {
      for (const server of servers) await server.stop();
      await database.drop();
    },
  };
}
