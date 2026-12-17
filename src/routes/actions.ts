import { Router } from "express";
import { prisma } from "../db";
import { HttpError } from "../errors";
import { idParams, updateAction } from "../schemas";

export const actions = Router();

actions.patch("/:id", async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { status } = updateAction.parse(req.body);

  // Only touch the row if the status really changes, so repeating a request keeps the first completedAt
  await prisma.action.updateMany({
    where: { id, status: { not: status } },
    data: { status, completedAt: status === "COMPLETED" ? new Date() : null },
  });

  const action = await prisma.action.findUnique({ where: { id } });
  if (!action) throw new HttpError(404, "Action not found");
  res.json(action);
});
