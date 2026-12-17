// The tests always use their own database, never the one in .env
export const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgresql://herdmetrics:herdmetrics@localhost:5433/herdmetrics_test";

process.env.DATABASE_URL = testDatabaseUrl;
process.env.API_KEY = "test-key-that-is-long-enough-to-pass";
