import cors from "cors";
import express from "express";
import { z } from "zod";

import { config } from "./config.js";
import { pool } from "./db.js";
import { ensureDatabaseExists } from "./ensure-db.js";
import { initializeDatabase } from "./init-db.js";
import { dateFilterSchema, workLogSchema } from "./validation.js";

type WorkLogRow = {
  id: number;
  work_date: string | Date;
  work_type_id: number;
  work_type_name: string;
  volume: string;
  unit: string;
  performer_name: string;
  notes: string | null;
};

function normalizeWorkDate(value: string | Date) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return value.slice(0, 10);
}

function mapWorkLog(row: WorkLogRow) {
  return {
    id: row.id,
    workDate: normalizeWorkDate(row.work_date),
    workTypeId: row.work_type_id,
    workTypeName: row.work_type_name,
    volume: Number(row.volume),
    unit: row.unit,
    performerName: row.performer_name,
    notes: row.notes,
  };
}

async function fetchWorkLogById(id: number) {
  const result = await pool.query<WorkLogRow>(
    `
      SELECT
        wl.id,
        TO_CHAR(wl.work_date, 'YYYY-MM-DD') AS work_date,
        wl.work_type_id,
        wt.name AS work_type_name,
        wl.volume,
        wl.unit,
        wl.performer_name,
        wl.notes
      FROM work_logs wl
      INNER JOIN work_types wt ON wt.id = wl.work_type_id
      WHERE wl.id = $1
    `,
    [id],
  );

  return result.rows[0] ? mapWorkLog(result.rows[0]) : null;
}

async function start() {
  await ensureDatabaseExists();
  await initializeDatabase();

  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.get("/api/work-types", async (_request, response, next) => {
    try {
      const result = await pool.query(
        "SELECT id, name FROM work_types ORDER BY name ASC",
      );
      response.json(result.rows);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/work-logs", async (request, response, next) => {
    try {
      const filters = dateFilterSchema.parse({
        dateFrom:
          typeof request.query.dateFrom === "string"
            ? request.query.dateFrom
            : undefined,
        dateTo:
          typeof request.query.dateTo === "string"
            ? request.query.dateTo
            : undefined,
      });

      const result = await pool.query<WorkLogRow>(
        `
          SELECT
            wl.id,
            TO_CHAR(wl.work_date, 'YYYY-MM-DD') AS work_date,
            wl.work_type_id,
            wt.name AS work_type_name,
            wl.volume,
            wl.unit,
            wl.performer_name,
            wl.notes
          FROM work_logs wl
          INNER JOIN work_types wt ON wt.id = wl.work_type_id
          WHERE ($1::date IS NULL OR wl.work_date >= $1::date)
            AND ($2::date IS NULL OR wl.work_date <= $2::date)
          ORDER BY wl.work_date DESC, wl.id DESC
        `,
        [filters.dateFrom ?? null, filters.dateTo ?? null],
      );

      response.json(result.rows.map(mapWorkLog));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/work-logs", async (request, response, next) => {
    try {
      const payload = workLogSchema.parse(request.body);

      const insertResult = await pool.query<{ id: number }>(
        `
          INSERT INTO work_logs (
            work_date,
            work_type_id,
            volume,
            unit,
            performer_name,
            notes
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING id
        `,
        [
          payload.workDate,
          payload.workTypeId,
          payload.volume,
          payload.unit.trim(),
          payload.performerName.trim(),
          payload.notes?.trim() ? payload.notes.trim() : null,
        ],
      );

      const created = await fetchWorkLogById(insertResult.rows[0].id);
      response.status(201).json(created);
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/work-logs/:id", async (request, response, next) => {
    try {
      const params = z.object({ id: z.coerce.number().int().positive() }).parse({
        id: request.params.id,
      });
      const payload = workLogSchema.parse(request.body);

      const updateResult = await pool.query<{ id: number }>(
        `
          UPDATE work_logs
          SET
            work_date = $1,
            work_type_id = $2,
            volume = $3,
            unit = $4,
            performer_name = $5,
            notes = $6
          WHERE id = $7
          RETURNING id
        `,
        [
          payload.workDate,
          payload.workTypeId,
          payload.volume,
          payload.unit.trim(),
          payload.performerName.trim(),
          payload.notes?.trim() ? payload.notes.trim() : null,
          params.id,
        ],
      );

      if (!updateResult.rows[0]) {
        response.status(404).json({ message: "Запись не найдена" });
        return;
      }

      const updated = await fetchWorkLogById(updateResult.rows[0].id);
      response.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/work-logs/:id", async (request, response, next) => {
    try {
      const params = z.object({ id: z.coerce.number().int().positive() }).parse({
        id: request.params.id,
      });

      const deleteResult = await pool.query<{ id: number }>(
        "DELETE FROM work_logs WHERE id = $1 RETURNING id",
        [params.id],
      );

      if (!deleteResult.rows[0]) {
        response.status(404).json({ message: "Запись не найдена" });
        return;
      }

      response.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction,
    ) => {
      console.error(error);

      if (error instanceof z.ZodError) {
        response.status(400).json({
          message: error.issues[0]?.message ?? "Некорректные данные",
        });
        return;
      }

      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23503"
      ) {
        response.status(400).json({
          message: "Выбранный вид работ не найден в справочнике",
        });
        return;
      }

      response.status(500).json({
        message: "Внутренняя ошибка сервера",
      });
    },
  );

  app.listen(config.port, () => {
    console.log(`API is listening on port ${config.port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start application", error);
  process.exit(1);
});
