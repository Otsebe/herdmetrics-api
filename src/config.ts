import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const config = {
  databaseUrl: required("DATABASE_URL"),
  apiKey: required("API_KEY"),
  port: Number(process.env.PORT ?? 3000),
};

if (config.apiKey.startsWith("replace-me") || config.apiKey.length < 24) {
  throw new Error("Set API_KEY in .env to a random value of at least 24 characters");
}
