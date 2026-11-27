import React from "react";
import { Pill, CalendarDays } from "lucide-react";
import { Button, EmptyState, ErrorState, LoadingState } from "../ui";

function parseDate(value) {
  if (!value) return null;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default function ReminderList({
  lang,
  reminders,
  loading,
  error,
  onRetry,
  onManage,
}) {
  const t = {
    ko: {
      note: "저장된 복용 약과 진료 일정 정보를 바탕으로 표시됩니다.",
      medLabel: "복용 약",
      apptLabel: "진료 일정",
      otherLabel: "기타",
      upcomingLabel: "예정",
      pastLabel: "지난",
      unknownDateLabel: "날짜 미정",
      emptyTitle: "아직 알림이 없습니다",
      emptyDesc: "복용 약이나 진료 일정을 추가하면 알림이 여기에 표시됩니다.",
      manageMeds: "복용 약 관리",
      manageAppts: "진료 일정 관리",
      loading: "불러오는 중…",
      loadError: "알림을 불러올 수 없습니다.",
      retry: "다시 시도",
    },
    en: {
      note: "Based on your saved medications and appointments.",
      medLabel: "Medications",
      apptLabel: "Appointments",
      otherLabel: "Other",
      upcomingLabel: "Upcoming",
      pastLabel: "Past",
      unknownDateLabel: "No date",
      emptyTitle: "No reminders yet",
      emptyDesc: "Reminders will appear here after you add medications or appointments.",
      manageMeds: "Manage Medications",
      manageAppts: "Manage Appointments",
      loading: "Loading…",
      loadError: "Unable to load reminders.",
      retry: "Retry",
    },
  };

  const activeT = t[lang] || t.en;

  if (loading) {
    return <LoadingState label={activeT.loading} />;
  }

  if (error) {
    return (
      <ErrorState
        title={activeT.loadError}
        onRetry={onRetry}
        retryLabel={activeT.retry}
      />
    );
  }

  const list = Array.isArray(reminders) ? reminders : [];

  if (list.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays size={32} aria-hidden="true" />}
        title={activeT.emptyTitle}
        description={activeT.emptyDesc}
        action={
          <div className="reminder-empty-actions">
            <Button variant="outline" onClick={() => onManage && onManage()}>
              {activeT.manageMeds}
            </Button>
            <Button variant="outline" onClick={() => onManage && onManage()}>
              {activeT.manageAppts}
            </Button>
          </div>
        }
      />
    );
  }

  const meds = list.filter((r) => r.type === "medication");
  const appts = list.filter((r) => r.type === "appointment");
  const others = list.filter(
    (r) => r.type !== "medication" && r.type !== "appointment"
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = [];
  const past = [];
  const unknown = [];
  appts.forEach((a) => {
    const d = parseDate(a.date);
    if (!d) unknown.push(a);
    else if (d >= today) upcoming.push(a);
    else past.push(a);
  });
  upcoming.sort((a, b) => parseDate(a.date) - parseDate(b.date));
  past.sort((a, b) => parseDate(b.date) - parseDate(a.date));

  const renderMed = (m, i) => (
    <div key={i} className="reminder-item">
      <span className="reminder-item__icon reminder-item__icon--medication" aria-hidden="true">
        <Pill size={20} />
      </span>
      <div className="reminder-item__body">
        <div className="reminder-item__title">{m.title}</div>
        <div className="reminder-item__meta">
          {[m.time, m.details].filter(Boolean).join(" · ")}
        </div>
      </div>
    </div>
  );

  const renderAppt = (a, i) => (
    <div key={i} className="reminder-item">
      <span className="reminder-item__icon reminder-item__icon--appointment" aria-hidden="true">
        <CalendarDays size={20} />
      </span>
      <div className="reminder-item__body">
        <div className="reminder-item__title">{a.title}</div>
        <div className="reminder-item__meta">
          {[a.date, a.time].filter(Boolean).join(" · ")}
          {a.details ? " (" + a.details + ")" : ""}
        </div>
      </div>
    </div>
  );

  const renderOther = (o, i) => (
    <div key={i} className="reminder-item">
      <span className="reminder-item__icon" aria-hidden="true">
        <CalendarDays size={20} />
      </span>
      <div className="reminder-item__body">
        <div className="reminder-item__title">{o.title || o.type}</div>
        <div className="reminder-item__meta">
          {[o.date, o.time].filter(Boolean).join(" · ") || o.details || ""}
        </div>
      </div>
    </div>
  );

  return (
    <div className="reminder-list">
      <p className="reminder-list__note">{activeT.note}</p>

      {meds.length > 0 && (
        <div className="reminder-group">
          <div className="reminder-group__title">{activeT.medLabel}</div>
          {meds.map(renderMed)}
        </div>
      )}

      {appts.length > 0 && (
        <div className="reminder-group">
          <div className="reminder-group__title">{activeT.apptLabel}</div>
          {upcoming.length > 0 && (
            <div className="reminder-subgroup">
              <div className="reminder-subgroup__title">{activeT.upcomingLabel}</div>
              {upcoming.map(renderAppt)}
            </div>
          )}
          {past.length > 0 && (
            <div className="reminder-subgroup">
              <div className="reminder-subgroup__title">{activeT.pastLabel}</div>
              {past.map(renderAppt)}
            </div>
          )}
          {unknown.length > 0 && (
            <div className="reminder-subgroup">
              <div className="reminder-subgroup__title">{activeT.unknownDateLabel}</div>
              {unknown.map(renderAppt)}
            </div>
          )}
        </div>
      )}

      {others.length > 0 && (
        <div className="reminder-group">
          <div className="reminder-group__title">{activeT.otherLabel}</div>
          {others.map(renderOther)}
        </div>
      )}
    </div>
  );
}