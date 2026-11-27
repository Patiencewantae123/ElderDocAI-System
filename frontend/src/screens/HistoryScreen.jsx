import React, { useEffect, useState } from "react";
import {
  getCheckInHistory,
  getExerciseHistory,
  getBloodPressureHistory,
} from "../services/dailyCareApi";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/ui";

const MOODS = [
  { value: "very_good", label: { ko: "매우 좋음", en: "Very Good" } },
  { value: "good", label: { ko: "좋음", en: "Good" } },
  { value: "okay", label: { ko: "보통", en: "Okay" } },
  { value: "not_good", label: { ko: "좋지 않음", en: "Not Good" } },
  { value: "bad", label: { ko: "나쁨", en: "Bad" } },
];

const ACTIVITY_TYPES = [
  { value: "walking", label: { ko: "걷기", en: "Walking" } },
  { value: "stretching", label: { ko: "스트레칭", en: "Stretching" } },
  { value: "exercise", label: { ko: "운동", en: "Exercise" } },
  { value: "cycling", label: { ko: "자전거", en: "Cycling" } },
  { value: "dancing", label: { ko: "춤", en: "Dancing" } },
  { value: "other", label: { ko: "기타", en: "Other" } },
];

function fmtDate(d) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

function localToday() {
  return fmtDate(new Date());
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return fmtDate(d);
}

function moodLabel(value, lang) {
  const found = MOODS.find((m) => m.value === value);
  return found ? found.label[lang] : value;
}

function activityLabel(value, lang) {
  const found = ACTIVITY_TYPES.find((t) => t.value === value);
  return found ? found.label[lang] : value;
}

export default function HistoryScreen() {
  const lang =
    localStorage.getItem("preferred_language") === "en" ? "en" : "ko";

  const userId = Number(localStorage.getItem("user_id"));
  const hasUser = Number.isInteger(userId) && userId > 0;

  const [range, setRange] = useState("7d");
  const [startDate, setStartDate] = useState(() => daysAgo(6));
  const [endDate, setEndDate] = useState(() => localToday());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [checkIns, setCheckIns] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [bpRecords, setBpRecords] = useState([]);

  const t = {
    ko: {
      title: "이력 및 분석",
      subtitle: "기록된 일상 돌봄 데이터를 기간별로 확인합니다.",
      last7: "최근 7일",
      last30: "최근 30일",
      start: "시작일",
      end: "종료일",
      invalidRange: "시작일이 종료일보다 늦을 수 없습니다.",
      loading: "불러오는 중…",
      loadError: "기록을 불러올 수 없습니다.",
      retry: "다시 시도",
      profileNeededTitle: "프로필을 먼저 등록해 주세요",
      profileNeededDesc: "이력 및 분석은 대시보드에서 프로필을 등록한 후 이용할 수 있습니다.",
      checkInsTitle: "안부 확인",
      checkInCount: "기록 수",
      moodDistribution: "기분 분포",
      mostFrequent: "가장 많은 기분",
      noCheckIns: "이 기간에 안부 확인 기록이 없습니다.",
      exercisesTitle: "운동·활동",
      totalMinutes: "총 운동 시간",
      activitiesCount: "활동 수",
      avgDuration: "평균 시간",
      activityBreakdown: "활동별 분포",
      minutesUnit: "분",
      noExercises: "이 기간에 운동 기록이 없습니다.",
      bpTitle: "혈압",
      bpCount: "측정 수",
      latestBp: "최근 측정",
      noBp: "이 기간에 혈압 기록이 없습니다.",
      daySummaryHint: "시작일과 종료일을 같은 날짜로 설정하면 하루 단위로 확인할 수 있습니다.",
    },
    en: {
      title: "History & Analytics",
      subtitle: "Review your recorded daily care data over time.",
      last7: "Last 7 days",
      last30: "Last 30 days",
      start: "Start",
      end: "End",
      invalidRange: "Start date must not be after end date.",
      loading: "Loading…",
      loadError: "Unable to load records.",
      retry: "Retry",
      profileNeededTitle: "Set up your profile first",
      profileNeededDesc: "History & analytics is available after you set up your profile from the Dashboard.",
      checkInsTitle: "Check-ins",
      checkInCount: "Check-ins",
      moodDistribution: "Mood distribution",
      mostFrequent: "Most frequent mood",
      noCheckIns: "No check-ins recorded in this period.",
      exercisesTitle: "Exercise & Activity",
      totalMinutes: "Total minutes",
      activitiesCount: "Activities",
      avgDuration: "Average duration",
      activityBreakdown: "Activity breakdown",
      minutesUnit: "min",
      noExercises: "No exercise recorded in this period.",
      bpTitle: "Blood Pressure",
      bpCount: "Measurements",
      latestBp: "Latest measurement",
      noBp: "No blood pressure recorded in this period.",
      daySummaryHint: "Set the same start and end date to review a single day.",
    },
  };

  const activeT = t[lang];

  const inRange = (dateStr) =>
    !dateStr ? false : dateStr >= startDate && dateStr <= endDate;

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const [ci, ex, bp] = await Promise.all([
        getCheckInHistory(userId, 100),
        getExerciseHistory(userId, 100),
        getBloodPressureHistory(userId, 100),
      ]);
      setCheckIns(
        (Array.isArray(ci) ? ci : []).filter((r) => inRange(r.check_in_date))
      );
      setExercises(
        (Array.isArray(ex) ? ex : []).filter((r) => inRange(r.record_date))
      );
      setBpRecords(
        (Array.isArray(bp) ? bp : []).filter((r) => inRange(r.record_date))
      );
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
  }, [startDate, endDate]);

  const applyPreset = (days) => {
    setRange(days === 7 ? "7d" : "30d");
    setStartDate(daysAgo(days - 1));
    setEndDate(localToday());
  };

  const invalidRange = startDate > endDate;

  const checkInCount = checkIns.length;
  const moodCounts = {};
  checkIns.forEach((r) => {
    moodCounts[r.mood] = (moodCounts[r.mood] || 0) + 1;
  });
  const moodEntries = MOODS.filter((m) => moodCounts[m.value]);
  const mostFrequent = moodEntries.reduce(
    (best, m) => (moodCounts[m.value] > (best ? moodCounts[best.value] : -1) ? m : best),
    null
  );

  const exerciseTotal = exercises.reduce((s, r) => s + (r.duration_minutes || 0), 0);
  const exerciseCount = exercises.length;
  const avgDuration = exerciseCount > 0 ? Math.round((exerciseTotal / exerciseCount) * 10) / 10 : null;
  const activityMap = {};
  exercises.forEach((r) => {
    const key = r.activity_type;
    if (!activityMap[key]) activityMap[key] = { count: 0, minutes: 0 };
    activityMap[key].count += 1;
    activityMap[key].minutes += r.duration_minutes || 0;
  });
  const activityEntries = ACTIVITY_TYPES.filter((a) => activityMap[a.value]).map((a) => ({
    type: a.value,
    count: activityMap[a.value].count,
    minutes: activityMap[a.value].minutes,
  }));

  const bpCount = bpRecords.length;
  const latestBp = bpRecords[0] || null;

  const renderMoodRow = (m, i) => (
    <div key={i} className="hist-row">
      <span className="hist-row__main">
        {moodLabel(m.mood, lang)} — {m.check_in_date}
      </span>
      {m.note && <span className="hist-row__sub">{m.note}</span>}
    </div>
  );

  const renderExerciseRow = (r, i) => (
    <div key={i} className="hist-row">
      <span className="hist-row__main">
        {activityLabel(r.activity_type, lang)} — {r.duration_minutes} {activeT.minutesUnit} — {r.record_date}
      </span>
      {r.notes && <span className="hist-row__sub">{r.notes}</span>}
    </div>
  );

  const renderBpRow = (r, i) => {
    const tpart = (r.recorded_at || "").split("T")[1] || "";
    const time = tpart.slice(0, 5);
    return (
      <div key={i} className="hist-row">
        <span className="hist-row__main">
          {r.systolic} / {r.diastolic} mmHg — {r.record_date}
        </span>
        <span className="hist-row__sub">
          {r.heart_rate != null ? "HR " + r.heart_rate + " bpm" : ""}
          {time ? (" · " + time) : ""}
          {r.notes ? (" · " + r.notes) : ""}
        </span>
      </div>
    );
  };

  return (
    <div className="history">
      <section className="dash-welcome">
        <div className="dash-welcome__text">
          <h2 className="dash-welcome__title">{activeT.title}</h2>
          <p className="dash-welcome__subtitle">{activeT.subtitle}</p>
        </div>
      </section>

      <div className="hist-controls">
        <Button variant={range === "7d" ? "primary" : "outline"} onClick={() => applyPreset(7)}>
          {activeT.last7}
        </Button>
        <Button variant={range === "30d" ? "primary" : "outline"} onClick={() => applyPreset(30)}>
          {activeT.last30}
        </Button>
        <label className="hist-control-label" htmlFor="hist-start">{activeT.start}</label>
        <input id="hist-start" className="hist-control-input" type="date" value={startDate} onChange={(e) => { setRange("custom"); setStartDate(e.target.value); }} />
        <label className="hist-control-label" htmlFor="hist-end">{activeT.end}</label>
        <input id="hist-end" className="hist-control-input" type="date" value={endDate} onChange={(e) => { setRange("custom"); setEndDate(e.target.value); }} />
      </div>

      {invalidRange && <p className="hist-warning">{activeT.invalidRange}</p>}
      <p className="hist-hint">{activeT.daySummaryHint}</p>

      {!hasUser ? (
        <EmptyState title={activeT.profileNeededTitle} description={activeT.profileNeededDesc} />
      ) : loading ? (
        <LoadingState label={activeT.loading} />
      ) : error ? (
        <ErrorState title={activeT.loadError} onRetry={load} retryLabel={activeT.retry} />
      ) : (
        <div className="hist-sections">
          <section aria-labelledby="hist-checkins">
            <h3 id="hist-checkins" className="dash-section-title">{activeT.checkInsTitle}</h3>
            <div className="hist-summary">
              <span>{activeT.checkInCount}: <strong>{checkInCount}</strong></span>
              {mostFrequent && <span>{activeT.mostFrequent}: <strong>{moodLabel(mostFrequent.value, lang)}</strong></span>}
            </div>
            {moodEntries.length > 0 && (
              <div className="hist-breakdown">
                <span className="hist-breakdown__title">{activeT.moodDistribution}</span>
                {moodEntries.map((m) => (
                  <span key={m.value} className="hist-chip">{moodLabel(m.value, lang)}: {moodCounts[m.value]}</span>
                ))}
              </div>
            )}
            {checkInCount === 0 ? (
              <EmptyState title={activeT.noCheckIns} />
            ) : (
              <div className="hist-list">{checkIns.map(renderMoodRow)}</div>
            )}
          </section>

          <section aria-labelledby="hist-exercise">
            <h3 id="hist-exercise" className="dash-section-title">{activeT.exercisesTitle}</h3>
            <div className="hist-summary">
              <span>{activeT.totalMinutes}: <strong>{exerciseTotal}</strong> {activeT.minutesUnit}</span>
              <span>{activeT.activitiesCount}: <strong>{exerciseCount}</strong></span>
              {avgDuration != null && <span>{activeT.avgDuration}: <strong>{avgDuration}</strong> {activeT.minutesUnit}</span>}
            </div>
            {activityEntries.length > 0 && (
              <div className="hist-breakdown">
                <span className="hist-breakdown__title">{activeT.activityBreakdown}</span>
                {activityEntries.map((a) => (
                  <span key={a.type} className="hist-chip">{activityLabel(a.type, lang)}: {a.count} · {a.minutes} {activeT.minutesUnit}</span>
                ))}
              </div>
            )}
            {exerciseCount === 0 ? (
              <EmptyState title={activeT.noExercises} />
            ) : (
              <div className="hist-list">{exercises.map(renderExerciseRow)}</div>
            )}
          </section>

          <section aria-labelledby="hist-bp">
            <h3 id="hist-bp" className="dash-section-title">{activeT.bpTitle}</h3>
            <div className="hist-summary">
              <span>{activeT.bpCount}: <strong>{bpCount}</strong></span>
              {latestBp && (
                <span>{activeT.latestBp}: <strong>{latestBp.systolic} / {latestBp.diastolic} mmHg</strong></span>
              )}
            </div>
            {bpCount === 0 ? (
              <EmptyState title={activeT.noBp} />
            ) : (
              <div className="hist-list">{bpRecords.map(renderBpRow)}</div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}