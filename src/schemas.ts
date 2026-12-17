import { ActionStatus, Breed, FeedType } from "./generated/prisma/client";
import { z } from "zod";

const herdSize = z.number().int().min(1).max(100_000);

export const idParams = z.object({ id: z.uuid() });

export const pagination = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createHerd = z.strictObject({
  name: z.string().trim().min(1).max(100),
  breed: z.enum(Breed),
});

export const updateHerd = z.strictObject({
  name: z.string().trim().min(1).max(100).optional(),
  breed: z.enum(Breed).optional(),
});


export const createAssessment = z.strictObject({
  feedType: z.enum(FeedType),
  herdSize,
});

export const createEstimate = z.strictObject({
  breed: z.enum(Breed),
  feedType: z.enum(FeedType),
  herdSize,
  reductionPercent: z.number().min(0).max(100).optional(),
});

export const createAction = z.strictObject({
  title: z.string().trim().min(1).max(200),
});

export const updateAction = z.strictObject({
  status: z.enum(ActionStatus),
});
