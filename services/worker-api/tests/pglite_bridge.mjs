/**
 * @file Ephemeral PGlite (in-memory WebAssembly Postgres) TCP socket bridge for `pytest`.
 *
 * Processing:
 *   1. Starts an in-memory PGlite database and binds `PGLiteSocketServer` on `127.0.0.1` port `0`.
 *   2. Writes a single `READY <dsn>` line to stdout so Python tests can connect with `psycopg2`.
 *   3. Shuts down cleanly when stdin closes (EOF) or on `SIGTERM`/`SIGINT`.
 *
 * Boundaries:
 *   `PGLiteSocketServer` multiplexes TCP clients onto one backend session, so it is not suitable
 *   for testing concurrent multi-session row locking; use `TEST_DATABASE_URL` for real Postgres locks.
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const db = new PGlite();
await db.waitReady;

const server = new PGLiteSocketServer({
  db,
  port: 0,
  host: "127.0.0.1",
  maxConnections: 10,
});

await server.start();
const rawConn = server.getServerConn();
const normalizedConn = rawConn.includes("://") ? rawConn : `postgresql://postgres:postgres@${rawConn}/postgres`;

// Emit a single-line ready signal so pytest can parse the ephemeral port immediately.
process.stdout.write(`READY ${normalizedConn}\n`);

async function shutdown() {
  try {
    await server.stop();
  } catch {
    // Ignore errors during teardown.
  }
  try {
    await db.close();
  } catch {
    // Ignore errors during teardown.
  }
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
process.stdin.resume();
process.stdin.on("end", shutdown);
