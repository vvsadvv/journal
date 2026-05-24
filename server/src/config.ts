import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirPath = path.dirname(currentFilePath);
const serverRootPath = path.resolve(currentDirPath, "..");

dotenv.config({
  path: path.join(serverRootPath, ".env.defaults"),
});

dotenv.config({
  path: path.join(serverRootPath, ".env"),
  override: true,
});

const dbUser = process.env.DB_USER ?? "postgres";
const dbPassword = process.env.DB_PASSWORD ?? "1";
const dbHost = process.env.DB_HOST ?? "localhost";
const dbPort = process.env.DB_PORT ?? "5432";
const dbName = process.env.DB_NAME ?? "construction_work_log";

const defaultDatabaseUrl = `postgres://${encodeURIComponent(
  dbUser,
)}:${encodeURIComponent(dbPassword)}@${dbHost}:${dbPort}/${dbName}`;

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? defaultDatabaseUrl,
};
