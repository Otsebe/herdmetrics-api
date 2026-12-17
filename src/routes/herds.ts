import { Router } from "express";
import { prisma } from "../db";
import { calculateEmissions } from "../engine/calculations";
import { HttpError } from "../errors";
import { createAction, createAssessment, createHerd, idParams, pagination, updateHerd } from "../schemas";

export const herds = Router();

async function findHerd(params: unknown) {
  const { id } = idParams.parse(params);
  const herd = await prisma.herd.findUnique({ where: { id } });
  if (!herd) throw new HttpError(404, "Herd not found");
  return herd;
}

herds.post("/", async (req, res) => {
  const herd = await prisma.herd.create({ data: createHerd.parse(req.body) });
  res.status(201).json(herd);
});

herds.get("/", async (req, res) => {
  const { page, limit } = pagination.parse(req.query);
  const [items, total] = await prisma.$transaction([
    prisma.herd.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.herd.count(),
  ]);
  res.json({ items, page, limit, total });
});

herds.get("/:id", async (req, res) => {
  const herd = await findHerd(req.params);
  const latestAssessment = await prisma.assessment.findFirst({
    where: { herdId: herd.id },
    orderBy: { createdAt: "desc" },
  });
  res.json({ ...herd, latestAssessment });
});

herds.patch("/:id", async (req, res) => {
  const herd = await findHerd(req.params);
  const { name } = updateHerd.parse(req.body);
  const updated = await prisma.herd.update({
    where: { id: herd.id },
    data: { name },
  });
  res.json(updated);
});

herds.delete("/:id", async (req, res) => {
  const herd = await findHerd(req.params);
  // deleteMany does not throw if another request deleted the herd first
  await prisma.herd.deleteMany({ where: { id: herd.id } });
  res.status(204).end();
});

herds.post("/:id/assessments", async (req, res) => {
  const herd = await findHerd(req.params);
  const input = createAssessment.parse(req.body);
  const { label: _label, ...results } = calculateEmissions({ breed: herd.breed, ...input });
  const assessment = await prisma.assessment.create({ data: { herdId: herd.id, ...input, ...results } });
  res.status(201).json(assessment);
});

herds.get("/:id/assessments", async (req, res) => {
  const herd = await findHerd(req.params);
  const { page, limit } = pagination.parse(req.query);
  const where = { herdId: herd.id };
  const [items, total] = await prisma.$transaction([
    prisma.assessment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.assessment.count({ where }),
  ]);
  res.json({ items, page, limit, total });
});

herds.post("/:id/actions", async (req, res) => {
  const herd = await findHerd(req.params);
  const { title } = createAction.parse(req.body);
  const action = await prisma.action.create({ data: { herdId: herd.id, title } });
  res.status(201).json(action);
});

herds.get("/:id/actions", async (req, res) => {
  const herd = await findHerd(req.params);
  const items = await prisma.action.findMany({
    where: { herdId: herd.id },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  res.json({ items });
});

/** Compares the first and latest assessments per animal, so buying or selling animals does not skew it. */
herds.get("/:id/progress", async (req, res) => {
  const herd = await findHerd(req.params);
  const where = { herdId: herd.id };
  const [first, latest, planned, completed] = await Promise.all([
    prisma.assessment.findFirst({ where, orderBy: { createdAt: "asc" } }),
    prisma.assessment.findFirst({ where, orderBy: { createdAt: "desc" } }),
    prisma.action.count({ where: { ...where, status: "PLANNED" } }),
    prisma.action.count({ where: { ...where, status: "COMPLETED" } }),
  ]);

  let methane = null;
  if (first && latest && first.id !== latest.id) {
    const before = first.entericPerAnimalAnnual + first.manurePerAnimalAnnual;
    const after = latest.entericPerAnimalAnnual + latest.manurePerAnimalAnnual;
    const round = (n: number) => Math.round(n * 100) / 100;
    methane = {
      firstKgPerAnimalAnnual: round(before),
      latestKgPerAnimalAnnual: round(after),
      changePercent: round(((after - before) / before) * 100),
    };
  }
  res.json({ herdId: herd.id, methane, actions: { planned, completed } });
});
