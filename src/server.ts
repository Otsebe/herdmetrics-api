import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./db";

const server = createApp().listen(config.port, (error?: Error) => {
  if (error) throw error;
  console.log(`HerdMetrics API running on http://localhost:${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  });
}
