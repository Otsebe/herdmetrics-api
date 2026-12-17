import { Router } from "express";
import { calculateEmissions, estimateReduction } from "../engine/calculations";
import { createEstimate } from "../schemas";

export const estimates = Router();

/** A one-off estimate. Nothing is saved, so no API key is needed. */
estimates.post("/", (req, res) => {
  const { reductionPercent, ...input } = createEstimate.parse(req.body);
  const emissions = calculateEmissions(input);
  res.json({
    emissions,
    reduction: reductionPercent === undefined ? null : estimateReduction(emissions, reductionPercent),
  });
});
