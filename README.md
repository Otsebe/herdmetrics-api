# HerdMetrics API

[![CI](https://github.com/Otsebe/herdmetrics-api/actions/workflows/ci.yml/badge.svg)](https://github.com/Otsebe/herdmetrics-api/actions/workflows/ci.yml)

A REST API that estimates a livestock herd's methane, saves each assessment, and tracks what the farmer plans to do about it. It uses the [HerdMetrics IPCC engine](https://github.com/Otsebe/herdmetrics-ipcc-engine), which powers an app that placed 3rd at the UbuntuNet Alliance Women Hackathon 2026.

**Built with:** TypeScript, Node.js, Express 5, Prisma 7, PostgreSQL 16, Zod, Jest, Docker

## Run it

You need Node.js 22.12 or later and Docker.

```bash
git clone https://github.com/Otsebe/herdmetrics-api.git
cd herdmetrics-api
npm install
cp .env.example .env
```

On Windows Command Prompt, use `copy` instead of `cp`.

Open `.env` and replace `API_KEY` with a long random value. The file shows a command that makes one. Then:

```bash
docker compose up -d --wait
npm run db:generate
npm run db:migrate
npm run dev
```

Open http://localhost:3000/health. You should see `{"status":"ok"}`.

## Endpoints

| Method | Path | What it does | API key |
|---|---|---|---|
| GET | `/health` | Checks the API and database | No |
| POST | `/api/estimates` | One-off estimate, nothing saved | No |
| POST | `/api/herds` | Add a herd | Yes |
| GET | `/api/herds` | List herds, with `page` and `limit` | Yes |
| GET | `/api/herds/:id` | One herd and its latest assessment | Yes |
| PATCH | `/api/herds/:id` | Rename a herd | Yes |
| DELETE | `/api/herds/:id` | Delete a herd and its data | Yes |
| POST | `/api/herds/:id/assessments` | Calculate and save an assessment | Yes |
| GET | `/api/herds/:id/assessments` | Assessment history | Yes |
| POST | `/api/herds/:id/actions` | Plan an action | Yes |
| GET | `/api/herds/:id/actions` | List the action plan | Yes |
| PATCH | `/api/actions/:id` | Mark an action `COMPLETED` or `PLANNED` | Yes |
| GET | `/api/herds/:id/progress` | Compare the first and latest assessments | Yes |

Send the key in an `x-api-key` header.

### Example

Request: `POST /api/estimates`

```json
{ "breed": "beef_cattle", "feedType": "grazing", "herdSize": 50, "reductionPercent": 20 }
```

Response:

```json
{
  "emissions": {
    "entericPerAnimalAnnual": 55.42,
    "manurePerAnimalAnnual": 5.3,
    "totalAnnualKgCH4": 3036.11,
    "totalMonthlyKgCH4": 253.01,
    "totalAnnualTonnesCO2e": 84.71,
    "label": "Beef cattle — grazing"
  },
  "reduction": {
    "reducedMonthlyKgCH4": 202.41,
    "monthlySavingKgCH4": 50.6,
    "reductionPercent": 20
  }
}
```

## Design decisions

- **Actions belong to the herd, not to an assessment.** Saving a new assessment can't overwrite the farmer's plan, and a test checks this.
- **Progress is measured per animal.** Buying or selling animals doesn't look like a change in methane.
- **Each assessment stores its own herd size and feed.** These change over time, so the history stays correct.

## Security

- Saved farm data needs an API key, which is compared in constant time.
- Zod checks every input and rejects unknown fields.
- Each client can make 100 requests a minute, and request bodies are limited to 10 KB.
- Clients never see internal error details.
- The server won't start with the example API key.

## Tests

```bash
npm test
```

The 17 tests run against a real PostgreSQL database. They use a separate one, `herdmetrics_test`, so your own data is safe.

## Limitations

- There is one shared API key, not a login for each farmer. Adding user accounts is the next step.
- The engine uses fixed values for each animal and feeding type, so results are estimates, not official inventory figures.

## Author

Otsebe Modirwagale: [GitHub](https://github.com/Otsebe) | [LinkedIn](https://www.linkedin.com/in/otsebe-modirwagale/)
