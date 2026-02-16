import { buildServer } from "./server";

async function main() {
  const port = Number(process.env.PORT ?? 4000);
  const host = process.env.HOST ?? "0.0.0.0";

  const app = buildServer();

  try {
    await app.listen({ host, port });
    process.stdout.write(`IHIS API listening on http://${host}:${port}\n`);
  } catch (error) {
    process.stderr.write(`Failed to start server: ${String(error)}\n`);
    process.exit(1);
  }
}

void main();
