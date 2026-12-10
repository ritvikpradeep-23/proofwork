import { defineConfig } from "drizzle-kit";

// `npm run db:generate` writes SQL to ./drizzle; `npm run db:migrate` applies it to DATABASE_URL.
export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
