import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/db";

const app = createApp({ requestsPerMinute: 10_000 });
const key = { "x-api-key": process.env.API_KEY as string };
const unknownId = "3f0c8c1e-6d0f-4b57-9a3e-0d2f5f7b1a11";

const post = (path: string, body: object) => request(app).post(path).set(key).send(body);
const get = (path: string) => request(app).get(path).set(key);
const patch = (path: string, body: object) => request(app).patch(path).set(key).send(body);

async function newHerd() {
  const res = await post("/api/herds", { name: "Boteti cattle post", breed: "beef_cattle" });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

beforeEach(() => prisma.herd.deleteMany());
afterAll(() => prisma.$disconnect());

describe("public routes", () => {
  it("reports that the database is reachable", async () => {
    const res = await request(app).get("/health");
    expect(res.body).toEqual({ status: "ok" });
  });

  it("estimates methane and a reduction without an API key", async () => {
    const res = await request(app)
      .post("/api/estimates")
      .send({ breed: "beef_cattle", feedType: "grazing", herdSize: 50, reductionPercent: 20 });
    expect(res.status).toBe(200);
    expect(res.body.emissions.totalMonthlyKgCH4).toBe(253.01);
    expect(res.body.reduction.monthlySavingKgCH4).toBe(50.6);
  });
});

describe("security", () => {
  it.each([{}, { "x-api-key": "wrong" }])("rejects a missing or wrong API key", async (headers) => {
    const res = await request(app).get("/api/herds").set(headers);
    expect(res.status).toBe(401);
  });

  it("limits how many requests a client can make", async () => {
    const limited = createApp({ requestsPerMinute: 1 });
    await request(limited).get("/api/herds").set(key).expect(200);
    await request(limited).get("/api/herds").set(key).expect(429);
  });
});

describe("validation", () => {
  it("names the fields that are wrong", async () => {
    const res = await post("/api/herds", { name: " ", breed: "unicorn" });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d: { field: string }) => d.field)).toEqual(["name", "breed"]);
  });

  it("rejects fields that a client must not set", async () => {
    const res = await post("/api/herds", { name: "A", breed: "goat", id: unknownId });
    expect(res.status).toBe(400);
  });

  it("returns 400 for broken JSON, a missing body and an id that is not a UUID", async () => {
    await request(app).post("/api/herds").set(key).type("json").send("{oops").expect(400);
    await request(app).post("/api/herds").set(key).expect(400);
    await get("/api/herds/123").expect(400);
  });

  it("returns 404 for a herd, action or route that does not exist", async () => {
    await get(`/api/herds/${unknownId}`).expect(404);
    await patch(`/api/actions/${unknownId}`, { status: "COMPLETED" }).expect(404);
    await request(app).get("/nothing-here").expect(404);
  });
});

describe("herds and assessments", () => {
  it("lists herds one page at a time", async () => {
    for (let i = 0; i < 3; i++) await newHerd();
    const res = await get("/api/herds?page=2&limit=2");
    expect(res.body.total).toBe(3);
    expect(res.body.items).toHaveLength(1);
  });

  it("saves assessments and returns the latest with the herd", async () => {
    const id = await newHerd();
    await post(`/api/herds/${id}/assessments`, { feedType: "grazing", herdSize: 50 }).expect(201);
    await post(`/api/herds/${id}/assessments`, { feedType: "mixed", herdSize: 40 }).expect(201);

    const herd = await get(`/api/herds/${id}`);
    expect(herd.body.latestAssessment.feedType).toBe("mixed");
    const history = await get(`/api/herds/${id}/assessments`);
    expect(history.body.total).toBe(2);
  });

  it("renames a herd and rejects an empty name", async () => {
  const id = await newHerd();
  const res = await patch(`/api/herds/${id}`, { name: "Letlhakane cattle post" });
  expect(res.status).toBe(200);
  expect(res.body.name).toBe("Letlhakane cattle post");
  await patch(`/api/herds/${id}`, { name: " " }).expect(400);
});

  it("deletes a herd together with its assessments and actions", async () => {
    const id = await newHerd();
    await post(`/api/herds/${id}/assessments`, { feedType: "grazing", herdSize: 5 });
    await post(`/api/herds/${id}/actions`, { title: "Plant Moringa" });
    await request(app).delete(`/api/herds/${id}`).set(key).expect(204);
    expect(await prisma.assessment.count()).toBe(0);
    expect(await prisma.action.count()).toBe(0);
  });
});

describe("action plan", () => {
  it("keeps planned and completed actions when a new assessment is saved", async () => {
    const id = await newHerd();
    const done = await post(`/api/herds/${id}/actions`, { title: "Plant Moringa" });
    await post(`/api/herds/${id}/actions`, { title: "Add a second water point" });
    await patch(`/api/actions/${done.body.id}`, { status: "COMPLETED" }).expect(200);

    await post(`/api/herds/${id}/assessments`, { feedType: "grazing", herdSize: 50 }).expect(201);

    const res = await get(`/api/herds/${id}/actions`);
    expect(res.body.items.map((a: { status: string }) => a.status)).toEqual(["COMPLETED", "PLANNED"]);
  });

  it("keeps the first completion date if the same request is sent twice", async () => {
    const id = await newHerd();
    const action = await post(`/api/herds/${id}/actions`, { title: "Plant Moringa" });
    const path = `/api/actions/${action.body.id}`;
    const first = await patch(path, { status: "COMPLETED" });
    const second = await patch(path, { status: "COMPLETED" });
    expect(first.body.completedAt).not.toBeNull();
    expect(second.body.completedAt).toBe(first.body.completedAt);
    const reopened = await patch(path, { status: "PLANNED" });
    expect(reopened.body.completedAt).toBeNull();
  });
});

describe("progress", () => {
  it("has no comparison until there are two assessments", async () => {
    const id = await newHerd();
    await post(`/api/herds/${id}/assessments`, { feedType: "grazing", herdSize: 50 });
    const res = await get(`/api/herds/${id}/progress`);
    expect(res.body.methane).toBeNull();
  });

  it("compares per animal, so a bigger herd alone shows no change", async () => {
    const id = await newHerd();
    await post(`/api/herds/${id}/assessments`, { feedType: "grazing", herdSize: 50 });
    await post(`/api/herds/${id}/assessments`, { feedType: "grazing", herdSize: 100 });
    const same = await get(`/api/herds/${id}/progress`);
    expect(same.body.methane.changePercent).toBe(0);

    await post(`/api/herds/${id}/assessments`, { feedType: "crop_residue", herdSize: 100 });
    const changed = await get(`/api/herds/${id}/progress`);
    expect(changed.body.methane).toEqual({
      firstKgPerAnimalAnnual: 60.72,
      latestKgPerAnimalAnnual: 55.1,
      changePercent: -9.26,
    });
  });
});
