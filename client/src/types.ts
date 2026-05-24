export type WorkType = {
  id: number;
  name: string;
};

export type WorkLog = {
  id: number;
  workDate: string;
  workTypeId: number;
  workTypeName: string;
  volume: number;
  unit: string;
  performerName: string;
  notes: string | null;
};

export type WorkLogPayload = {
  workDate: string;
  workTypeId: number;
  volume: number;
  unit: string;
  performerName: string;
  notes?: string;
};

