import { z } from "zod";

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const normalized = new Date(Date.UTC(year, month - 1, day));

  return (
    normalized.getUTCFullYear() === year &&
    normalized.getUTCMonth() === month - 1 &&
    normalized.getUTCDate() === day
  );
}

const isoDateSchema = z
  .string()
  .refine((value) => isIsoDate(value), "Дата должна быть в формате YYYY-MM-DD");

export const workLogSchema = z.object({
  workDate: isoDateSchema,
  workTypeId: z.coerce.number().int().positive(),
  volume: z.coerce.number().positive("Объём должен быть больше нуля"),
  unit: z.string().trim().min(1, "Укажите единицу измерения").max(20),
  performerName: z
    .string()
    .trim()
    .min(3, "Укажите ФИО исполнителя")
    .max(120),
  notes: z.string().trim().max(500).optional(),
});

export const dateFilterSchema = z.object({
  dateFrom: isoDateSchema.optional(),
  dateTo: isoDateSchema.optional(),
});

