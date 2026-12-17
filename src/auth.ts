import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { config } from "./config";
import { HttpError } from "./errors";

const sha256 = (value: string) => createHash("sha256").update(value).digest();
const expected = sha256(config.apiKey);

/** Requires a valid x-api-key header. Compares hashes in constant time so timing reveals nothing. */
export const requireApiKey: RequestHandler = (req, _res, next) => {
  const key = req.get("x-api-key");
  if (!key || !timingSafeEqual(sha256(key), expected)) {
    throw new HttpError(401, "Missing or invalid API key");
  }
  next();
};
