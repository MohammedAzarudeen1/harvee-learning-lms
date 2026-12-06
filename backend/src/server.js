import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { env } from "./config/env.js";

let server;

async function startServer() {
  await connectDatabase();
  const app = createApp();
  server = app.listen(env.port, () => {
    console.log(`Backend listening on http://localhost:${env.port}`);
  });
}

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down server...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

startServer().catch((err) => {
  console.error("Failed to start backend:", err.message);
  process.exit(1);
});
