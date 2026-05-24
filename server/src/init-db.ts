import { pool } from "./db.js";

const seedWorkTypes = [
  "Кладка перегородок",
  "Монтаж опалубки",
  "Бетонирование",
  "Армирование",
  "Штукатурные работы",
  "Монтаж инженерных сетей",
];

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

async function waitForDatabase() {
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (error) {
      if (attempt === 20) {
        throw error;
      }

      console.warn(`Database is not ready yet. Retry ${attempt}/20`);
      await wait(2000);
    }
  }
}

export async function initializeDatabase() {
  await waitForDatabase();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS work_types (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS work_logs (
      id SERIAL PRIMARY KEY,
      work_date DATE NOT NULL,
      work_type_id INTEGER NOT NULL REFERENCES work_types(id) ON DELETE RESTRICT,
      volume NUMERIC(10, 2) NOT NULL CHECK (volume > 0),
      unit VARCHAR(20) NOT NULL,
      performer_name VARCHAR(120) NOT NULL,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `);

  await pool.query(`
    DROP TRIGGER IF EXISTS work_logs_set_updated_at ON work_logs;
    CREATE TRIGGER work_logs_set_updated_at
    BEFORE UPDATE ON work_logs
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();
  `);

  for (const workType of seedWorkTypes) {
    await pool.query(
      `
        INSERT INTO work_types (name)
        VALUES ($1)
        ON CONFLICT (name) DO NOTHING
      `,
      [workType],
    );
  }
}

