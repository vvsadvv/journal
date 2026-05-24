import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

import {
  createWorkLog,
  deleteWorkLog,
  getWorkLogs,
  getWorkTypes,
  updateWorkLog,
} from "./api";
import type { WorkLog, WorkLogPayload, WorkType } from "./types";

type SortDirection = "desc" | "asc";

type FormState = {
  workDate: string;
  workTypeId: string;
  volume: string;
  unit: string;
  performerName: string;
  notes: string;
};

type ConfirmationState =
  | {
      kind: "create";
      payload: WorkLogPayload;
      workTypeName: string;
    }
  | {
      kind: "update";
      id: number;
      payload: WorkLogPayload;
      workTypeName: string;
    }
  | {
      kind: "delete";
      log: WorkLog;
    };

function getToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function createInitialFormState(): FormState {
  return {
    workDate: getToday(),
    workTypeId: "",
    volume: "",
    unit: "м³",
    performerName: "",
    notes: "",
  };
}

function getConfirmationContent(confirmation: ConfirmationState) {
  if (confirmation.kind === "create") {
    return {
      badge: "Подтверждение",
      title: "Добавить запись в журнал?",
      description: `Будет создана запись за ${confirmation.payload.workDate}: ${confirmation.workTypeName}, ${confirmation.payload.volume} ${confirmation.payload.unit}, исполнитель ${confirmation.payload.performerName}.`,
      confirmLabel: "Добавить запись",
      confirmClassName: "button",
      pendingLabel: "Добавляем...",
    };
  }

  if (confirmation.kind === "update") {
    return {
      badge: "Подтверждение",
      title: "Сохранить изменения?",
      description: `Запись будет обновлена: ${confirmation.workTypeName}, ${confirmation.payload.volume} ${confirmation.payload.unit}, дата ${confirmation.payload.workDate}.`,
      confirmLabel: "Сохранить изменения",
      confirmClassName: "button",
      pendingLabel: "Сохраняем...",
    };
  }

  return {
    badge: "Опасное действие",
    title: "Удалить запись?",
    description: `Запись "${confirmation.log.workTypeName}" за ${confirmation.log.workDate} будет удалена без возможности восстановления.`,
    confirmLabel: "Удалить запись",
    confirmClassName: "button button--danger",
    pendingLabel: "Удаляем...",
  };
}

type ConfirmationModalProps = {
  confirmation: ConfirmationState;
  isSaving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

function ConfirmationModal({
  confirmation,
  isSaving,
  onCancel,
  onConfirm,
}: ConfirmationModalProps) {
  const content = getConfirmationContent(confirmation);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
      <div className="modal__backdrop" onClick={isSaving ? undefined : onCancel} />
      <div className="modal__card">
        <span className="modal__badge">{content.badge}</span>
        <div className="modal__body">
          <h3 id="confirm-modal-title">{content.title}</h3>
          <p className="modal__description">{content.description}</p>
        </div>
        <div className="modal__actions">
          <button
            className="button button--secondary"
            type="button"
            onClick={onCancel}
            disabled={isSaving}
          >
            Отмена
          </button>
          <button
            className={content.confirmClassName}
            type="button"
            onClick={onConfirm}
            disabled={isSaving}
          >
            {isSaving ? content.pendingLabel : content.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [workTypes, setWorkTypes] = useState<WorkType[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLog[]>([]);
  const [form, setForm] = useState<FormState>(createInitialFormState);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(null);

  async function loadWorkLogs() {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const logs = await getWorkLogs({});
      setWorkLogs(logs);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Не удалось загрузить журнал",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    async function loadTypes() {
      try {
        const types = await getWorkTypes();
        setWorkTypes(types);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить справочник работ",
        );
      }
    }

    loadTypes().catch(() => {
      setErrorMessage("Не удалось загрузить справочник работ");
    });
  }, []);

  useEffect(() => {
    loadWorkLogs().catch(() => {
      setErrorMessage("Не удалось загрузить журнал");
      setIsLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!confirmation) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSaving) {
        setConfirmation(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [confirmation, isSaving]);

  const visibleLogs = workLogs
    .filter((log) => {
      if (dateFrom && log.workDate < dateFrom) {
        return false;
      }

      if (dateTo && log.workDate > dateTo) {
        return false;
      }

      return true;
    })
    .sort((left, right) => {
      const comparison = left.workDate.localeCompare(right.workDate);
      return sortDirection === "asc" ? comparison : -comparison;
    });

  function resetForm() {
    setForm(createInitialFormState());
    setEditingId(null);
    setFormMessage(null);
  }

  function handleFieldChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function validateForm() {
    if (!form.workDate) {
      return "Укажите дату выполнения";
    }

    if (!form.workTypeId) {
      return "Выберите вид работ";
    }

    if (!form.volume || Number(form.volume) <= 0) {
      return "Укажите корректный объём";
    }

    if (!form.unit.trim()) {
      return "Укажите единицу измерения";
    }

    if (!form.performerName.trim()) {
      return "Укажите исполнителя";
    }

    return null;
  }

  function toPayload(): WorkLogPayload {
    return {
      workDate: form.workDate,
      workTypeId: Number(form.workTypeId),
      volume: Number(form.volume),
      unit: form.unit.trim(),
      performerName: form.performerName.trim(),
      notes: form.notes.trim(),
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validateForm();
    if (validationError) {
      setFormMessage(validationError);
      return;
    }

    setFormMessage(null);
    const payload = toPayload();
    const selectedWorkType =
      workTypes.find((workType) => workType.id === payload.workTypeId)?.name ??
      "Выбранный вид работ";

    if (editingId === null) {
      setConfirmation({
        kind: "create",
        payload,
        workTypeName: selectedWorkType,
      });
      return;
    }

    setConfirmation({
      kind: "update",
      id: editingId,
      payload,
      workTypeName: selectedWorkType,
    });
  }

  function handleEdit(log: WorkLog) {
    setEditingId(log.id);
    setFormMessage(null);
    setForm({
      workDate: log.workDate,
      workTypeId: String(log.workTypeId),
      volume: String(log.volume),
      unit: log.unit,
      performerName: log.performerName,
      notes: log.notes ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleDelete(log: WorkLog) {
    setConfirmation({
      kind: "delete",
      log,
    });
  }

  async function handleConfirmAction() {
    if (!confirmation) {
      return;
    }

    setIsSaving(true);

    try {
      if (confirmation.kind === "create") {
        await createWorkLog(confirmation.payload);
        resetForm();
      } else if (confirmation.kind === "update") {
        await updateWorkLog(confirmation.id, confirmation.payload);
        resetForm();
      } else {
        await deleteWorkLog(confirmation.log.id);

        if (editingId === confirmation.log.id) {
          resetForm();
        }
      }

      setConfirmation(null);
      await loadWorkLogs();
    } catch (error) {
      const fallbackMessage =
        confirmation.kind === "delete"
          ? "Не удалось удалить запись"
          : "Не удалось сохранить запись";
      const message = error instanceof Error ? error.message : fallbackMessage;

      if (confirmation.kind === "delete") {
        setErrorMessage(message);
      } else {
        setFormMessage(message);
      }

      setConfirmation(null);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <main className="layout">
        <section className="hero card">
          <p className="eyebrow">Внутренний инструмент прораба</p>
          <div className="hero__heading">
            <div>
              <h1>Журнал работ на объекте</h1>
              <p className="hero__lead">
                Фиксируйте выполненные работы по дням, исполнителям и объёмам без
                ручных таблиц и потерянных заметок.
              </p>
            </div>
            <div className="hero__stats">
              <span className="stat">
                <strong>{workLogs.length}</strong>
                <span>записей в журнале</span>
              </span>
              <span className="stat">
                <strong>{workTypes.length}</strong>
                <span>видов работ в справочнике</span>
              </span>
            </div>
          </div>
        </section>

        <section className="card card--filters">
          <div className="section-title">
            <h2>Фильтр и сортировка</h2>
            <p>Оставьте только нужный период и переключайте порядок дат.</p>
          </div>
          <div className="filters-grid">
            <label>
              <span>Дата с</span>
              <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
            </label>
            <label>
              <span>Дата по</span>
              <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
            </label>
            <label>
              <span>Сортировка</span>
              <select
                value={sortDirection}
                onChange={(event) =>
                  setSortDirection(event.target.value as SortDirection)
                }
              >
                <option value="desc">Сначала новые</option>
                <option value="asc">Сначала старые</option>
              </select>
            </label>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
            >
              Сбросить фильтр
            </button>
          </div>
        </section>

        <section className="content-grid">
          <article className="card">
            <div className="section-title">
              <h2>{editingId === null ? "Новая запись" : "Редактирование записи"}</h2>
              <p>
                Обязательные поля проверяются и на клиенте, и на сервере.
              </p>
            </div>

            <form className="entry-form" onSubmit={handleSubmit}>
              <label>
                <span>Дата выполнения</span>
                <input
                  name="workDate"
                  type="date"
                  value={form.workDate}
                  onChange={handleFieldChange}
                  required
                />
              </label>

              <label>
                <span>Вид работ</span>
                <select
                  name="workTypeId"
                  value={form.workTypeId}
                  onChange={handleFieldChange}
                  required
                >
                  <option value="">Выберите вид работ</option>
                  {workTypes.map((workType) => (
                    <option key={workType.id} value={workType.id}>
                      {workType.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="entry-form__row">
                <label>
                  <span>Объём</span>
                  <input
                    name="volume"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.volume}
                    onChange={handleFieldChange}
                    required
                  />
                </label>

                <label>
                  <span>Единица измерения</span>
                  <input
                    name="unit"
                    type="text"
                    value={form.unit}
                    onChange={handleFieldChange}
                    placeholder="м², м³, шт"
                    required
                  />
                </label>
              </div>

              <label>
                <span>Исполнитель</span>
                <input
                  name="performerName"
                  type="text"
                  value={form.performerName}
                  onChange={handleFieldChange}
                  placeholder="ФИО бригадира или работника"
                  required
                />
              </label>

              <label>
                <span>Комментарий</span>
                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleFieldChange}
                  placeholder="При необходимости можно уточнить детали работ"
                  rows={4}
                />
              </label>

              {formMessage ? <p className="message message--error">{formMessage}</p> : null}

              <div className="entry-form__actions">
                <button className="button" type="submit" disabled={isSaving}>
                  {isSaving
                    ? "Сохраняем..."
                    : editingId === null
                      ? "Добавить запись"
                      : "Сохранить изменения"}
                </button>
                {editingId !== null ? (
                  <button
                    className="button button--secondary"
                    type="button"
                    onClick={resetForm}
                  >
                    Отменить редактирование
                  </button>
                ) : null}
              </div>
            </form>
          </article>

          <article className="card">
            <div className="section-title">
              <h2>Журнал</h2>
              <p>Удаляйте и редактируйте записи прямо из списка.</p>
            </div>

            {errorMessage ? <p className="message message--error">{errorMessage}</p> : null}

            {isLoading ? (
              <p className="message">Загрузка журнала...</p>
            ) : visibleLogs.length === 0 ? (
              <p className="message">
                Записей пока нет. Добавьте первую выполненную работу.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="journal-table">
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Вид работ</th>
                      <th>Объём</th>
                      <th>Исполнитель</th>
                      <th>Комментарий</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLogs.map((log) => (
                      <tr key={log.id}>
                        <td data-label="Дата">{log.workDate}</td>
                        <td data-label="Вид работ">{log.workTypeName}</td>
                        <td data-label="Объём">
                          {log.volume} {log.unit}
                        </td>
                        <td data-label="Исполнитель">{log.performerName}</td>
                        <td data-label="Комментарий">{log.notes || "—"}</td>
                        <td data-label="Действия" className="actions-cell">
                          <button
                            className="text-button"
                            type="button"
                            onClick={() => handleEdit(log)}
                          >
                            Редактировать
                          </button>
                          <button
                            className="text-button text-button--danger"
                            type="button"
                            onClick={() => handleDelete(log)}
                          >
                            Удалить
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </section>
      </main>
      {confirmation ? (
        <ConfirmationModal
          confirmation={confirmation}
          isSaving={isSaving}
          onCancel={() => setConfirmation(null)}
          onConfirm={handleConfirmAction}
        />
      ) : null}
    </div>
  );
}

export default App;
