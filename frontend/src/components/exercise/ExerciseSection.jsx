import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Dumbbell } from "lucide-react";
import {
  getDailyExercise,
  saveExercise,
  updateExercise,
  deleteExercise,
} from "../../services/dailyCareApi";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from "../ui";

const ACTIVITY_TYPES = [
  { value: "walking", label: { ko: "걷기", en: "Walking" } },
  { value: "stretching", label: { ko: "스트레칭", en: "Stretching" } },
  { value: "exercise", label: { ko: "운동", en: "Exercise" } },
  { value: "cycling", label: { ko: "자전거", en: "Cycling" } },
  { value: "dancing", label: { ko: "춤", en: "Dancing" } },
  { value: "other", label: { ko: "기타", en: "Other" } },
];

function activityLabel(value, lang) {
  const found = ACTIVITY_TYPES.find((t) => t.value === value);
  return found ? found.label[lang] : value;
}

function localToday() {
  const d = new Date();
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

function localNowTime() {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

export default function ExerciseSection({ lang }) {
  const userId = Number(localStorage.getItem("user_id"));
  const hasUser = Number.isInteger(userId) && userId > 0;

  const [date, setDate] = useState(localToday());
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const t = {
    ko: {
      viewDateLabel: "조회 날짜",
      addBtn: "활동 기록 추가",
      totalLabel: "오늘의 활동",
      minutesUnit: "분",
      activitiesUnit: "개 활동",
      emptyTitle: "기록된 활동이 없습니다",
      emptyDesc: "활동을 기록해 보세요.",
      loading: "불러오는 중…",
      loadError: "활동 기록을 불러올 수 없습니다.",
      retry: "다시 시도",
      activityTypeLabel: "활동 종류",
      durationLabel: "시간(분)",
      durationPlaceholder: "예: 20",
      dateLabel: "날짜",
      timeLabel: "시간",
      notesLabel: "메모 (선택)",
      notesPlaceholder: "활동 내용을 간단히 적어보세요.",
      save: "저장",
      saving: "저장 중…",
      edit: "수정",
      delete: "삭제",
      cancel: "취소",
      deleting: "삭제 중…",
      confirmDelete: "삭제",
      deleteConfirmText: "이 활동 기록을 삭제하시겠습니까?",
      typeRequired: "활동 종류를 선택해 주세요.",
      durationRequired: "1분 이상의 시간을 입력해 주세요.",
      dateRequired: "날짜를 선택해 주세요.",
      timeRequired: "시간을 선택해 주세요.",
      savedMsg: "활동이 저장되었습니다.",
      deletedMsg: "활동이 삭제되었습니다.",
      saveError: "저장에 실패했습니다. 다시 시도해 주세요.",
      deleteError: "삭제에 실패했습니다. 다시 시도해 주세요.",
      notSpecified: "메모 없음",
      addTitle: "활동 추가",
      editTitle: "활동 수정",
      profileNeededTitle: "프로필을 먼저 등록해 주세요",
      profileNeededDesc: "활동 기록은 대시보드에서 프로필을 등록한 후 이용할 수 있습니다.",
    },
    en: {
      viewDateLabel: "Date",
      addBtn: "Add Activity",
      totalLabel: "Total activity",
      minutesUnit: "min",
      activitiesUnit: "activities",
      emptyTitle: "No activities recorded",
      emptyDesc: "Record an activity to get started.",
      loading: "Loading…",
      loadError: "Unable to load activities.",
      retry: "Retry",
      activityTypeLabel: "Activity type",
      durationLabel: "Duration (minutes)",
      durationPlaceholder: "e.g., 20",
      dateLabel: "Date",
      timeLabel: "Time",
      notesLabel: "Notes (optional)",
      notesPlaceholder: "Briefly describe the activity.",
      save: "Save",
      saving: "Saving…",
      edit: "Edit",
      delete: "Delete",
      cancel: "Cancel",
      deleting: "Deleting…",
      confirmDelete: "Delete",
      deleteConfirmText: "Delete this activity record?",
      typeRequired: "Please select an activity type.",
      durationRequired: "Enter a duration of at least 1 minute.",
      dateRequired: "Please select a date.",
      timeRequired: "Please select a time.",
      savedMsg: "Activity saved.",
      deletedMsg: "Activity deleted.",
      saveError: "Failed to save. Please try again.",
      deleteError: "Failed to delete. Please try again.",
      notSpecified: "No note",
      addTitle: "Add Activity",
      editTitle: "Edit Activity",
      profileNeededTitle: "Set up your profile first",
      profileNeededDesc: "Activity tracking is available after you set up your profile from the Dashboard.",
    },
  };

  const activeT = t[lang] || t.en;

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await getDailyExercise(userId, date);
      const list = Array.isArray(data.records) ? data.records : [];
      setRecords(list);
      setTotal(data.total_minutes || 0);
      setCount(data.count || list.length);
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasUser) {
      load();
    } else {
      setLoading(false);
    }
  }, [date]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      activity_type: "",
      duration_minutes: "",
      date,
      time: localNowTime(),
      notes: "",
    });
    setFeedback(null);
    setFormOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    const tpart = (record.recorded_at || "").split("T")[1] || "";
    setForm({
      activity_type: record.activity_type,
      duration_minutes: String(record.duration_minutes),
      date: record.record_date,
      time: tpart.slice(0, 5) || localNowTime(),
      notes: record.notes || "",
    });
    setFeedback(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const setField = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async () => {
    if (!form.activity_type) {
      setFeedback({ type: "error", text: activeT.typeRequired });
      return;
    }
    const minutes = Number(form.duration_minutes);
    if (!Number.isInteger(minutes) || minutes <= 0) {
      setFeedback({ type: "error", text: activeT.durationRequired });
      return;
    }
    if (!form.date) {
      setFeedback({ type: "error", text: activeT.dateRequired });
      return;
    }
    if (!form.time) {
      setFeedback({ type: "error", text: activeT.timeRequired });
      return;
    }
    const recorded_at = form.date + "T" + form.time + ":00";
    setSaving(true);
    setFeedback(null);
    try {
      if (editing) {
        const payload = {};
        if (form.activity_type !== editing.activity_type) payload.activity_type = form.activity_type;
        if (minutes !== editing.duration_minutes) payload.duration_minutes = minutes;
        if (form.date !== editing.record_date) payload.record_date = form.date;
        if (recorded_at !== editing.recorded_at) payload.recorded_at = recorded_at;
        const newNote = form.notes.trim();
        if (newNote !== (editing.notes || "")) payload.notes = newNote || null;
        await updateExercise(editing.id, payload);
      } else {
        await saveExercise({
          user_id: userId,
          activity_type: form.activity_type,
          duration_minutes: minutes,
          record_date: form.date,
          recorded_at,
          notes: form.notes.trim() || null,
        });
      }
      setFeedback({ type: "success", text: activeT.savedMsg });
      setFormOpen(false);
      setEditing(null);
      if (!editing && form.date !== date) setDate(form.date);
      await load();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", text: activeT.saveError });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (record) => {
    setDeleteTarget(record);
    setFeedback(null);
  };

  const cancelDelete = () => setDeleteTarget(null);

  const doDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteExercise(deleteTarget.id);
      setFeedback({ type: "success", text: activeT.deletedMsg });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", text: activeT.deleteError });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="exercise">
      {feedback && (
        <div role="status">
          <StatusBadge variant={feedback.type === "error" ? "danger" : "success"}>
            {feedback.text}
          </StatusBadge>
        </div>
      )}

      {!hasUser && (
        <EmptyState
          icon={<Dumbbell size={32} aria-hidden="true" />}
          title={activeT.profileNeededTitle}
          description={activeT.profileNeededDesc}
        />
      )}

      {hasUser && (
        <>
          <div className="exercise-toolbar">
            <label className="exercise-date-label" htmlFor="exercise-date">
              {activeT.viewDateLabel}
            </label>
            <input
              id="exercise-date"
              className="exercise-date-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <Button variant="primary" onClick={openAdd}>
              <Plus size={18} aria-hidden="true" />
              {activeT.addBtn}
            </Button>
          </div>

          {formOpen && !deleteTarget && (
            <Card title={editing ? activeT.editTitle : activeT.addTitle}>
              <form
                className="exercise-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
                noValidate
              >
                <div className="exercise-form__field">
                  <label className="exercise-form__label" htmlFor="ex-type">
                    {activeT.activityTypeLabel} <span className="exercise-required">*</span>
                  </label>
                  <select
                    id="ex-type"
                    className="exercise-form__input"
                    value={form.activity_type}
                    onChange={(e) => setField("activity_type", e.target.value)}
                    aria-required="true"
                  >
                    <option value="">{activeT.activityTypeLabel}</option>
                    {ACTIVITY_TYPES.map((at) => (
                      <option key={at.value} value={at.value}>
                        {at.label[lang]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="exercise-form__field">
                  <label className="exercise-form__label" htmlFor="ex-duration">
                    {activeT.durationLabel} <span className="exercise-required">*</span>
                  </label>
                  <input
                    id="ex-duration"
                    className="exercise-form__input"
                    type="number"
                    min="1"
                    value={form.duration_minutes}
                    onChange={(e) => setField("duration_minutes", e.target.value)}
                    placeholder={activeT.durationPlaceholder}
                    aria-required="true"
                  />
                </div>

                <div className="exercise-form__field">
                  <label className="exercise-form__label" htmlFor="ex-date">
                    {activeT.dateLabel} <span className="exercise-required">*</span>
                  </label>
                  <input
                    id="ex-date"
                    className="exercise-form__input"
                    type="date"
                    value={form.date}
                    onChange={(e) => setField("date", e.target.value)}
                    aria-required="true"
                  />
                </div>

                <div className="exercise-form__field">
                  <label className="exercise-form__label" htmlFor="ex-time">
                    {activeT.timeLabel} <span className="exercise-required">*</span>
                  </label>
                  <input
                    id="ex-time"
                    className="exercise-form__input"
                    type="time"
                    value={form.time}
                    onChange={(e) => setField("time", e.target.value)}
                    aria-required="true"
                  />
                </div>

                <div className="exercise-form__field">
                  <label className="exercise-form__label" htmlFor="ex-notes">
                    {activeT.notesLabel}
                  </label>
                  <textarea
                    id="ex-notes"
                    className="exercise-form__input"
                    rows={2}
                    maxLength={1000}
                    value={form.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    placeholder={activeT.notesPlaceholder}
                  />
                </div>

                <div className="exercise-form__actions">
                  <Button variant="ghost" type="button" onClick={closeForm} disabled={saving}>
                    {activeT.cancel}
                  </Button>
                  <Button variant="primary" type="submit" disabled={saving}>
                    {saving ? activeT.saving : activeT.save}
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {deleteTarget && !formOpen && (
            <Card>
              <div className="exercise-confirm">
                <p className="exercise-confirm__text">
                  {activeT.deleteConfirmText}{" "}
                  <span className="exercise-confirm__name">
                    {activityLabel(deleteTarget.activity_type, lang)}
                  </span>
                </p>
                <div className="exercise-confirm__actions">
                  <Button variant="outline" onClick={cancelDelete} disabled={deleting}>
                    {activeT.cancel}
                  </Button>
                  <Button variant="danger" onClick={doDelete} disabled={deleting}>
                    {deleting ? activeT.deleting : activeT.confirmDelete}
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {!formOpen && !deleteTarget && (
            loading ? (
              <LoadingState label={activeT.loading} />
            ) : error ? (
              <ErrorState title={activeT.loadError} onRetry={load} retryLabel={activeT.retry} />
            ) : records.length === 0 ? (
              <EmptyState
                icon={<Dumbbell size={32} aria-hidden="true" />}
                title={activeT.emptyTitle}
                description={activeT.emptyDesc}
              />
            ) : (
              <>
                <div className="exercise-summary">
                  <span>
                    {activeT.totalLabel}: <strong>{total}</strong> {activeT.minutesUnit}
                  </span>
                  <span>·</span>
                  <span>
                    <strong>{count}</strong> {activeT.activitiesUnit}
                  </span>
                </div>
                <div className="exercise-list">
                  {records.map((record) => {
                    const tpart = (record.recorded_at || "").split("T")[1] || "";
                    const time = tpart.slice(0, 5);
                    return (
                      <div key={record.id} className="exercise-item">
                        <div className="exercise-item__info">
                          <div className="exercise-item__title">
                            {activityLabel(record.activity_type, lang)} — {record.duration_minutes}{" "}
                            {activeT.minutesUnit}
                          </div>
                          {time && <div className="exercise-item__meta">{time}</div>}
                          {record.notes && (
                            <div className="exercise-item__notes">{record.notes}</div>
                          )}
                        </div>
                        <div className="exercise-item__actions">
                          <Button variant="outline" onClick={() => openEdit(record)}>
                            <Pencil size={16} aria-hidden="true" />
                            {activeT.edit}
                          </Button>
                          <Button variant="danger" onClick={() => confirmDelete(record)}>
                            <Trash2 size={16} aria-hidden="true" />
                            {activeT.delete}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )
          )}
        </>
      )}
    </div>
  );
}