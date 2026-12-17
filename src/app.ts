import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { requireApiKey } from "./auth";
import { prisma } from "./db";
import { errorHandler, notFound } from "./errors";
import { actions } from "./routes/actions";
import { estimates } from "./routes/estimates";
import { herds } from "./routes/herds";

export function createApp({ requestsPerMinute = 100 } = {}) {
  const app = express();
  app.use(helmet());

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "database unavailable" });
    }
  });

  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: requestsPerMinute,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many requests, try again in a minute" },
    }),
  );
  app.use("/api/estimates", express.json({ limit: "10kb" }), estimates);
  // Check the key before reading the body
  app.use("/api/herds", requireApiKey, express.json({ limit: "10kb" }), herds);
  app.use("/api/actions", requireApiKey, express.json({ limit: "10kb" }), actions);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
