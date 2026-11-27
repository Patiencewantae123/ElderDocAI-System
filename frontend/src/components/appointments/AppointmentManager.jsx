import React, { useEffect, useState } from "react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import {
  getAppointments,
  saveAppointment,
  deleteAppointment,
} from "../../services/ragApi";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from "../ui";

const EMPTY_FORM = {
  title: "",
  appointment_date: "",
  appointment_time: "",
  location: "",
  notes: "",
};

function parseDate(value) {
  if (!value) return null;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default function AppointmentManager({ lang }) {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const userId = Number(localStorage.getItem("user_id"));
  const hasUser = Number.isInteger(userId) && userId > 0;

  const t = {
    ko: {
      addBtn: "진료 일정 추가",
      delete: "삭제",
      cancel: "취소",
      save: "저장",
      saving: "저장 중…",
      deleting: "삭제 중…",
      confirmDelete: "삭제",
      addTitle: "진료 일정 추가",
      titleLabel: "진료 제목",
      titlePlaceholder: "예: 정기 검진",
      dateLabel: "날짜",
      timeLabel: "시간",
      locationLabel: "장소",
      locationPlaceholder: "예: 서울시립병원",
      notesLabel: "메모",
      notesPlaceholder: "추가 메모",
      notSpecified: "미지정",
      upcomingLabel: "예정된 일정",
      pastLabel: "지난 일정",
      otherLabel: "날짜 미정",
      emptyTitle: "예정된 진료 일정이 없습니다",
      emptyDesc: "진료 일정을 추가해 보세요.",
      loading: "불러오는 중…",
      loadError: "진료 일정을 불러올 수 없습니다.",
      retry: "다시 시도",
      saveError: "저장에 실패했습니다. 다시 시도해 주세요.",
      deleteError: "삭제에 실패했습니다. 다시 시도해 주세요.",
      titleRequired: "진료 제목을 입력해 주세요.",
      dateRequired: "날짜를 선택해 주세요.",
      timeRequired: "시간을 선택해 주세요.",
      savedMsg: "진료 일정이 저장되었습니다.",
      deletedMsg: "진료 일정이 삭제되었습니다.",
      deleteConfirmText: "정말 삭제하시겠습니까?",
      profileNeededTitle: "프로필을 먼저 등록해 주세요",
      profileNeededDesc: "진료 일정을 관리하려면 대시보드에서 프로필을 등록해 주세요.",
    },
    en: {
      addBtn: "Add Appointment",
      delete: "Delete",
      cancel: "Cancel",
      save: "Save",
      saving: "Saving…",
      deleting: "Deleting…",
      confirmDelete: "Delete",
      addTitle: "Add Appointment",
      titleLabel: "Appointment title",
      titlePlaceholder: "e.g., Annual checkup",
      dateLabel: "Date",
      timeLabel: "Time",
      locationLabel: "Location",
      locationPlaceholder: "e.g., City Hospital",
      notesLabel: "Notes",
      notesPlaceholder: "Additional notes",
      notSpecified: "Not specified",
      upcomingLabel: "Upcoming",
      pastLabel: "Past",
      otherLabel: "Undated",
      emptyTitle: "No appointments scheduled",
      emptyDesc: "Add your appointments here.",
      loading: "Loading…",
      loadError: "Unable to load appointments.",
      retry: "Retry",
      saveError: "Failed to save. Please try again.",
      deleteError: "Failed to delete. Please try again.",
      titleRequired: "Please enter an appointment title.",
      dateRequired: "Please select a date.",
      timeRequired: "Please select a time.",
      savedMsg: "Appointment saved.",
      deletedMsg: "Appointment deleted.",
      deleteConfirmText: "Are you sure you want to delete",
      profileNeededTitle: "Set up your profile first",
      profileNeededDesc: "Set up your profile from the Dashboard to manage appointments.",
    },
  };

  const activeT = t[lang] || t.en;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAppointments(userId);
      setAppointments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError(activeT.loadError);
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
  }, []);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setFeedback(null);
    setFormOpen(true);
  };

  const closeForm = () => setFormOpen(false);

  const setField = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async () => {
    const title = form.title.trim();
    if (!title) {
      setFeedback({ type: "error", text: activeT.titleRequired });
      return;
    }
    if (!form.appointment_date) {
      setFeedback({ type: "error", text: activeT.dateRequired });
      return;
    }
    if (!form.appointment_time) {
      setFeedback({ type: "error", text: activeT.timeRequired });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await saveAppointment({
        user_id: userId,
        title,
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        location: form.location.trim() || null,
        notes: form.notes.trim() || null,
      });
      setFeedback({ type: "success", text: activeT.savedMsg });
      setFormOpen(false);
      await load();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", text: activeT.saveError });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (appt) => {
    setDeleteTarget(appt);
    setFeedback(null);
  };

  const cancelDelete = () => setDeleteTarget(null);

  const doDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteAppointment(deleteTarget.id);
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

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = [];
  const past = [];
  const other = [];
  appointments.forEach((appt) => {
    const d = parseDate(appt.appointment_date);
    if (!d) other.push(appt);
    else if (d >= today) upcoming.push(appt);
    else past.push(appt);
  });
  upcoming.sort((a, b) => parseDate(a.appointment_date) - parseDate(b.appointment_date));
  past.sort((a, b) => parseDate(b.appointment_date) - parseDate(a.appointment_date));

  const renderItem = (appt) => (
    <div key={appt.id} className="appt-item">
      <div className="appt-item__info">
        <div className="appt-item__title">{appt.title}</div>
        <div className="appt-item__datetime">
          {appt.appointment_date || ""}
          {appt.appointment_time ? ` · ${appt.appointment_time}` : ""}
        </div>
        {appt.location && (
          <div className="appt-item__location">{appt.location}</div>
        )}
        {appt.notes && <div className="appt-item__notes">{appt.notes}</div>}
      </div>
      <div className="appt-item__actions">
        <Button variant="danger" onClick={() => confirmDelete(appt)}>
          <Trash2 size={16} aria-hidden="true" />
          {activeT.delete}
        </Button>
      </div>
    </div>
  );

  const renderGroup = (label, items) =>
    items.length === 0 ? null : (
      <div className="appt-group">
        <div className="appt-group__title">{label}</div>
        <div className="appt-list">{items.map(renderItem)}</div>
      </div>
    );

  return (
    <div className="appt-manager">
      {feedback && (
        <div className="appt-feedback" role="status">
          <StatusBadge variant={feedback.type === "error" ? "danger" : "success"}>
            {feedback.text}
          </StatusBadge>
        </div>
      )}

      {!hasUser && (
        <EmptyState
          icon={<CalendarDays size={32} aria-hidden="true" />}
          title={activeT.profileNeededTitle}
          description={activeT.profileNeededDesc}
        />
      )}

      {hasUser && deleteTarget && (
        <Card>
          <div className="appt-confirm">
            <p className="appt-confirm__text">
              {activeT.deleteConfirmText}{" "}
              <span className="appt-confirm__name">{deleteTarget.title}</span>?
            </p>
            <div className="appt-confirm__actions">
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

      {hasUser && formOpen && !deleteTarget && (
        <Card title={activeT.addTitle}>
          <form
            className="appt-form"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            noValidate
          >
            <div className="appt-form__field">
              <label className="appt-form__label" htmlFor="appt-title">
                {activeT.titleLabel} <span className="appt-required">*</span>
              </label>
              <input
                id="appt-title"
                className="appt-form__input"
                type="text"
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder={activeT.titlePlaceholder}
                aria-required="true"
              />
            </div>

            <div className="appt-form__field">
              <label className="appt-form__label" htmlFor="appt-date">
                {activeT.dateLabel} <span className="appt-required">*</span>
              </label>
              <input
                id="appt-date"
                className="appt-form__input"
                type="date"
                value={form.appointment_date}
                onChange={(e) => setField("appointment_date", e.target.value)}
                aria-required="true"
              />
            </div>

            <div className="appt-form__field">
              <label className="appt-form__label" htmlFor="appt-time">
                {activeT.timeLabel} <span className="appt-required">*</span>
              </label>
              <input
                id="appt-time"
                className="appt-form__input"
                type="time"
                value={form.appointment_time}
                onChange={(e) => setField("appointment_time", e.target.value)}
                aria-required="true"
              />
            </div>

            <div className="appt-form__field">
              <label className="appt-form__label" htmlFor="appt-location">
                {activeT.locationLabel}
              </label>
              <input
                id="appt-location"
                className="appt-form__input"
                type="text"
                value={form.location}
                onChange={(e) => setField("location", e.target.value)}
                placeholder={activeT.locationPlaceholder}
              />
            </div>

            <div className="appt-form__field">
              <label className="appt-form__label" htmlFor="appt-notes">
                {activeT.notesLabel}
              </label>
              <textarea
                id="appt-notes"
                className="appt-form__input"
                value={form.notes}
                onChange={(e) => setField("notes", e.target.value)}
                placeholder={activeT.notesPlaceholder}
              />
            </div>

            <div className="appt-form__actions">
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

      {hasUser && !formOpen && !deleteTarget && (
        <>
          <div className="appt-toolbar">
            <Button variant="primary" onClick={openAdd}>
              <Plus size={18} aria-hidden="true" />
              {activeT.addBtn}
            </Button>
          </div>

          {loading ? (
            <LoadingState label={activeT.loading} />
          ) : error ? (
            <ErrorState title={error} onRetry={load} retryLabel={activeT.retry} />
          ) : appointments.length === 0 ? (
            <EmptyState
              icon={<CalendarDays size={32} aria-hidden="true" />}
              title={activeT.emptyTitle}
              description={activeT.emptyDesc}
            />
          ) : (
            <>
              {renderGroup(activeT.upcomingLabel, upcoming)}
              {renderGroup(activeT.pastLabel, past)}
              {renderGroup(activeT.otherLabel, other)}
            </>
          )}
        </>
      )}
    </div>
  );
}