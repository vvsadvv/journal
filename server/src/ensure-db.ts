import { Client } from "pg";

import { config } from "./config.js";

function getParsedDatabaseUrl() {
  return new URL(config.databaseUrl);
}

function getDatabaseName() {
  const databaseName = getParsedDatabaseUrl().pathname.replace(/^\//, "");

  if (!databaseName) {
    throw new Error("DATABASE_URL must include a database name");
  }

  return databaseName;
}

function getMaintenanceDatabaseUrl() {
  const url = getParsedDatabaseUrl();
  url.pathname = "/postgres";
  return url.toString();
}

function escapeIdentifier(value: string) {
  return value.replace(/"/g, "\"\"");
}

export async function ensureDatabaseExists() {
  const databaseName = getDatabaseName();

  if (databaseName === "postgres") {
    return;
  }

  const client = new Client({
    connectionString: getMaintenanceDatabaseUrl(),
  });

  await client.connect();

  try {
    const result = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [databaseName],
    );

    if (result.rowCount && result.rowCount > 0) {
      return;
    }

    await client.query(
      `CREATE DATABASE "${escapeIdentifier(databaseName)}"`,
    );
  } finally {
    await client.end();
  }
}
