import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, HeartPulse } from "lucide-react";
import {
  getDailyBloodPressure,
  saveBloodPressure,
  updateBloodPressure,
  deleteBloodPressure,
} from "../../services/dailyCareApi";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from "../ui";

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

export default function BloodPressureSection({ lang }) {
  const userId = Number(localStorage.getItem("user_id"));
  const hasUser = Number.isInteger(userId) && userId > 0;

  const [date, setDate] = useState(localToday());
  const [records, setRecords] = useState([]);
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
      addBtn: "측정 기록 추가",
      countUnit: "회 측정",
      emptyTitle: "이 날짜의 측정 기록이 없습니다",
      emptyDesc: "혈압을 측정하고 기록해 보세요.",
      loading: "불러오는 중…",
      loadError: "혈압 기록을 불러올 수 없습니다.",
      retry: "다시 시도",
      systolicLabel: "수축기(최고) 혈압",
      systolicPlaceholder: "예: 120",
      diastolicLabel: "이완기(최저) 혈압",
      diastolicPlaceholder: "예: 80",
      heartRateLabel: "심박수 (선택)",
      heartRatePlaceholder: "예: 72",
      dateLabel: "날짜",
      timeLabel: "시간",
      notesLabel: "메모 (선택)",
      notesPlaceholder: "측정 상황을 간단히 적어보세요.",
      save: "저장",
      saving: "저장 중…",
      edit: "수정",
      delete: "삭제",
      cancel: "취소",
      deleting: "삭제 중…",
      confirmDelete: "삭제",
      deleteConfirmText: "이 혈압 측정 기록을 삭제하시겠습니까?",
      systolicRequired: "수축기 혈압을 입력해 주세요.",
      diastolicRequired: "이완기 혈압을 입력해 주세요.",
      heartRateInvalid: "심박수는 1 이상의 숫자여야 합니다.",
      dateRequired: "날짜를 선택해 주세요.",
      timeRequired: "시간을 선택해 주세요.",
      savedMsg: "혈압 기록이 저장되었습니다.",
      deletedMsg: "혈압 기록이 삭제되었습니다.",
      saveError: "저장에 실패했습니다. 다시 시도해 주세요.",
      deleteError: "삭제에 실패했습니다. 다시 시도해 주세요.",
      addTitle: "혈압 측정 추가",
      editTitle: "혈압 측정 수정",
      heartRateUnit: "bpm",
      noHeartRate: "심박수 미기록",
      profileNeededTitle: "프로필을 먼저 등록해 주세요",
      profileNeededDesc: "혈압 기록은 대시보드에서 프로필을 등록한 후 이용할 수 있습니다.",
      disclaimer: "혈압 기록은 기록 및 추적용으로만 사용됩니다. 의학적 진단이나 치료를 대신하지 않으며, 의료진의 안내를 따라 주세요.",
    },
    en: {
      viewDateLabel: "Date",
      addBtn: "Add Measurement",
      countUnit: "measurements",
      emptyTitle: "No measurements for this date",
      emptyDesc: "Record a blood pressure reading to get started.",
      loading: "Loading…",
      loadError: "Unable to load blood pressure records.",
      retry: "Retry",
      systolicLabel: "Systolic (top number)",
      systolicPlaceholder: "e.g., 120",
      diastolicLabel: "Diastolic (bottom number)",
      diastolicPlaceholder: "e.g., 80",
      heartRateLabel: "Heart rate (optional)",
      heartRatePlaceholder: "e.g., 72",
      dateLabel: "Date",
      timeLabel: "Time",
      notesLabel: "Notes (optional)",
      notesPlaceholder: "Briefly describe when measured.",
      save: "Save",
      saving: "Saving…",
      edit: "Edit",
      delete: "Delete",
      cancel: "Cancel",
      deleting: "Deleting…",
      confirmDelete: "Delete",
      deleteConfirmText: "Delete this blood pressure record?",
      systolicRequired: "Please enter the systolic value.",
      diastolicRequired: "Please enter the diastolic value.",
      heartRateInvalid: "Heart rate must be a positive number.",
      dateRequired: "Please select a date.",
      timeRequired: "Please select a time.",
      savedMsg: "Blood pressure record saved.",
      deletedMsg: "Blood pressure record deleted.",
      saveError: "Failed to save. Please try again.",
      deleteError: "Failed to delete. Please try again.",
      addTitle: "Add Blood Pressure",
      editTitle: "Edit Blood Pressure",
      heartRateUnit: "bpm",
      noHeartRate: "No heart rate recorded",
      profileNeededTitle: "Set up your profile first",
      profileNeededDesc: "Blood pressure tracking is available after you set up your profile from the Dashboard.",
      disclaimer: "Blood pressure readings are for recording and tracking only. They do not replace medical advice. Follow your healthcare provider's guidance.",
    },
  };

  const activeT = t[lang] || t.en;

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await getDailyBloodPressure(userId, date);
      const list = Array.isArray(data.records) ? data.records : [];
      setRecords(list);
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
      systolic: "",
      diastolic: "",
      heart_rate: "",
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
      systolic: String(record.systolic),
      diastolic: String(record.diastolic),
      heart_rate: record.heart_rate != null ? String(record.heart_rate) : "",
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
    const systolic = Number(form.systolic);
    const diastolic = Number(form.diastolic);
    if (!Number.isInteger(systolic) || systolic <= 0) {
      setFeedback({ type: "error", text: activeT.systolicRequired });
      return;
    }
    if (!Number.isInteger(diastolic) || diastolic <= 0) {
      setFeedback({ type: "error", text: activeT.diastolicRequired });
      return;
    }
    const hrRaw = form.heart_rate;
    let heartRate = null;
    if (hrRaw !== "" && hrRaw != null) {
      heartRate = Number(hrRaw);
      if (!Number.isInteger(heartRate) || heartRate <= 0) {
        setFeedback({ type: "error", text: activeT.heartRateInvalid });
        return;
      }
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
        if (systolic !== editing.systolic) payload.systolic = systolic;
        if (diastolic !== editing.diastolic) payload.diastolic = diastolic;
        if (heartRate !== (editing.heart_rate != null ? editing.heart_rate : null)) {
          payload.heart_rate = heartRate;
        }
        if (form.date !== editing.record_date) payload.record_date = form.date;
        if (recorded_at !== editing.recorded_at) payload.recorded_at = recorded_at;
        const newNote = form.notes.trim();
        if (newNote !== (editing.notes || "")) payload.notes = newNote || null;
        await updateBloodPressure(editing.id, payload);
      } else {
        await saveBloodPressure({
          user_id: userId,
          systolic,
          diastolic,
          heart_rate: heartRate,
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
      await deleteBloodPressure(deleteTarget.id);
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
    <div className="bloodpressure">
      {feedback && (
        <div role="status">
          <StatusBadge variant={feedback.type === "error" ? "danger" : "success"}>
            {feedback.text}
          </StatusBadge>
        </div>
      )}

      <p className="bp-disclaimer">{activeT.disclaimer}</p>

      {!hasUser && (
        <EmptyState
          icon={<HeartPulse size={32} aria-hidden="true" />}
          title={activeT.profileNeededTitle}
          description={activeT.profileNeededDesc}
        />
      )}

      {hasUser && (
        <>
          <div className="bp-toolbar">
            <label className="bp-date-label" htmlFor="bp-date">
              {activeT.viewDateLabel}
            </label>
            <input
              id="bp-date"
              className="bp-date-input"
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
                className="bp-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
                noValidate
              >
                <div className="bp-form__field">
                  <label className="bp-form__label" htmlFor="bp-systolic">
                    {activeT.systolicLabel} <span className="bp-required">*</span>
                  </label>
                  <input
                    id="bp-systolic"
                    className="bp-form__input"
                    type="number"
                    min="1"
                    value={form.systolic}
                    onChange={(e) => setField("systolic", e.target.value)}
                    placeholder={activeT.systolicPlaceholder}
                    aria-required="true"
                  />
                </div>

                <div className="bp-form__field">
                  <label className="bp-form__label" htmlFor="bp-diastolic">
                    {activeT.diastolicLabel} <span className="bp-required">*</span>
                  </label>
                  <input
                    id="bp-diastolic"
                    className="bp-form__input"
                    type="number"
                    min="1"
                    value={form.diastolic}
                    onChange={(e) => setField("diastolic", e.target.value)}
                    placeholder={activeT.diastolicPlaceholder}
                    aria-required="true"
                  />
                </div>

                <div className="bp-form__field">
                  <label className="bp-form__label" htmlFor="bp-heart-rate">
                    {activeT.heartRateLabel}
                  </label>
                  <input
                    id="bp-heart-rate"
                    className="bp-form__input"
                    type="number"
                    min="1"
                    value={form.heart_rate}
                    onChange={(e) => setField("heart_rate", e.target.value)}
                    placeholder={activeT.heartRatePlaceholder}
                  />
                </div>

                <div className="bp-form__field">
                  <label className="bp-form__label" htmlFor="bp-fdate">
                    {activeT.dateLabel} <span className="bp-required">*</span>
                  </label>
                  <input
                    id="bp-fdate"
                    className="bp-form__input"
                    type="date"
                    value={form.date}
                    onChange={(e) => setField("date", e.target.value)}
                    aria-required="true"
                  />
                </div>

                <div className="bp-form__field">
                  <label className="bp-form__label" htmlFor="bp-ftime">
                    {activeT.timeLabel} <span className="bp-required">*</span>
                  </label>
                  <input
                    id="bp-ftime"
                    className="bp-form__input"
                    type="time"
                    value={form.time}
                    onChange={(e) => setField("time", e.target.value)}
                    aria-required="true"
                  />
                </div>

                <div className="bp-form__field">
                  <label className="bp-form__label" htmlFor="bp-notes">
                    {activeT.notesLabel}
                  </label>
                  <textarea
                    id="bp-notes"
                    className="bp-form__input"
                    rows={2}
                    maxLength={1000}
                    value={form.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    placeholder={activeT.notesPlaceholder}
                  />
                </div>

                <div className="bp-form__actions">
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
              <div className="bp-confirm">
                <p className="bp-confirm__text">
                  {activeT.deleteConfirmText}{" "}
                  <span className="bp-confirm__name">
                    {deleteTarget.systolic} / {deleteTarget.diastolic}
                  </span>
                </p>
                <div className="bp-confirm__actions">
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
                icon={<HeartPulse size={32} aria-hidden="true" />}
                title={activeT.emptyTitle}
                description={activeT.emptyDesc}
              />
            ) : (
              <>
                <div className="exercise-summary">
                  <span>
                    <strong>{count}</strong> {activeT.countUnit}
                  </span>
                </div>
                <div className="bp-list">
                  {records.map((record) => {
                    const tpart = (record.recorded_at || "").split("T")[1] || "";
                    const time = tpart.slice(0, 5);
                    return (
                      <div key={record.id} className="bp-item">
                        <div className="bp-item__info">
                          <div className="bp-item__reading">
                            {record.systolic} / {record.diastolic} mmHg
                          </div>
                          <div className="bp-item__meta">
                            {record.heart_rate != null
                              ? activeT.heartRateLabel + ": " + record.heart_rate + " " + activeT.heartRateUnit
                              : activeT.noHeartRate}
                          </div>
                          {time && <div className="bp-item__meta">{time}</div>}
                          {record.notes && (
                            <div className="bp-item__notes">{record.notes}</div>
                          )}
                        </div>
                        <div className="bp-item__actions">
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