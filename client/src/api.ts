import type { WorkLog, WorkLogPayload, WorkType } from "./types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api";

function normalizeWorkDate(value: string) {
  return value.slice(0, 10);
}

function normalizeWorkLog(workLog: WorkLog): WorkLog {
  return {
    ...workLog,
    workDate: normalizeWorkDate(workLog.workDate),
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    ...init,
  });

  if (!response.ok) {
    const errorPayload = (await response.json().catch(() => null)) as
      | { message?: string }
      | null;

    throw new Error(errorPayload?.message ?? "Не удалось выполнить запрос");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function getWorkTypes() {
  return request<WorkType[]>("/work-types");
}

export async function getWorkLogs(filters: {
  dateFrom?: string;
  dateTo?: string;
}) {
  const params = new URLSearchParams();

  if (filters.dateFrom) {
    params.set("dateFrom", filters.dateFrom);
  }

  if (filters.dateTo) {
    params.set("dateTo", filters.dateTo);
  }

  const query = params.toString();
  const workLogs = await request<WorkLog[]>(
    `/work-logs${query ? `?${query}` : ""}`,
  );
  return workLogs.map(normalizeWorkLog);
}

export async function createWorkLog(payload: WorkLogPayload) {
  const workLog = await request<WorkLog>("/work-logs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return normalizeWorkLog(workLog);
}

export async function updateWorkLog(id: number, payload: WorkLogPayload) {
  const workLog = await request<WorkLog>(`/work-logs/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return normalizeWorkLog(workLog);
}

export async function deleteWorkLog(id: number) {
  return request<void>(`/work-logs/${id}`, {
    method: "DELETE",
  });
}
