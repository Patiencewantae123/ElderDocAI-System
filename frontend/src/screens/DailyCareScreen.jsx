import React, { useEffect, useState } from "react";
import { getCheckIn, saveCheckIn } from "../services/dailyCareApi";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from "../components/ui";
import ExerciseSection from "../components/exercise/ExerciseSection";
import BloodPressureSection from "../components/bloodpressure/BloodPressureSection";

const MOODS = [
  { value: "very_good", icon: "😄", label: { ko: "매우 좋음", en: "Very Good" } },
  { value: "good", icon: "🙂", label: { ko: "좋음", en: "Good" } },
  { value: "okay", icon: "😐", label: { ko: "보통", en: "Okay" } },
  { value: "not_good", icon: "😟", label: { ko: "좋지 않음", en: "Not Good" } },
  { value: "bad", icon: "😔", label: { ko: "나쁨", en: "Bad" } },
];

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

export default function DailyCareScreen() {
  const lang =
    localStorage.getItem("preferred_language") === "en" ? "en" : "ko";

  const t = {
    ko: {
      title: "일상 돌봄",
      subtitle: "오늘의 기분과 상태를 간단히 기록해 보세요.",
      checkinTitle: "오늘의 안부 확인",
      exerciseTitle: "운동·활동",
      bloodPressureTitle: "혈압",
      dateLabel: "날짜",
      moodLabel: "오늘의 기분은 어떠세요?",
      moodRequired: "기분을 선택해 주세요.",
      noteLabel: "메모 (선택)",
      notePlaceholder: "오늘 어땠는지 간단히 적어보세요.",
      save: "저장",
      saving: "저장 중…",
      savedMsg: "오늘의 안부가 저장되었습니다.",
      saveError: "저장에 실패했습니다. 다시 시도해 주세요.",
      loading: "불러오는 중…",
      loadError: "안부 확인을 불러올 수 없습니다.",
      retry: "다시 시도",
      profileNeededTitle: "프로필을 먼저 등록해 주세요",
      profileNeededDesc: "일상 돌봄 기록은 대시보드에서 프로필을 등록한 후 이용할 수 있습니다.",
      futureTitle: "곧 제공될 기능",
      water: "수분",
      activity: "활동",
      meals: "식사",
      bloodPressure: "혈압",
      comingSoon: "준비 중",
    },
    en: {
      title: "Daily Care",
      subtitle: "Record how you are feeling today.",
      checkinTitle: "Daily Check-in",
      exerciseTitle: "Exercise & Activity",
      bloodPressureTitle: "Blood Pressure",
      dateLabel: "Date",
      moodLabel: "How are you feeling today?",
      moodRequired: "Please select a mood.",
      noteLabel: "Note (optional)",
      notePlaceholder: "Write a short note about your day.",
      save: "Save Check-in",
      saving: "Saving…",
      savedMsg: "Your check-in was saved.",
      saveError: "Failed to save. Please try again.",
      loading: "Loading…",
      loadError: "Unable to load your check-in.",
      retry: "Retry",
      profileNeededTitle: "Set up your profile first",
      profileNeededDesc: "Daily care is available after you set up your profile from the Dashboard.",
      futureTitle: "Coming soon",
      water: "Water",
      activity: "Activity",
      meals: "Meals",
      bloodPressure: "Blood Pressure",
      comingSoon: "Coming soon",
    },
  };

  const activeT = t[lang];

  const userId = Number(localStorage.getItem("user_id"));
  const hasUser = Number.isInteger(userId) && userId > 0;
  const today = localToday();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [mood, setMood] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await getCheckIn(userId, today);
      if (data && data.exists && data.check_in) {
        setMood(data.check_in.mood || "");
        setNote(data.check_in.note || "");
      } else {
        setMood("");
        setNote("");
      }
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
  }, []);

  const save = async () => {
    if (!mood) {
      setFeedback({ type: "error", text: activeT.moodRequired });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await saveCheckIn({
        user_id: userId,
        check_in_date: today,
        mood,
        note: note.trim() || null,
      });
      setFeedback({ type: "success", text: activeT.savedMsg });
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", text: activeT.saveError });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="health">
      <section className="dash-welcome">
        <div className="dash-welcome__text">
          <h2 className="dash-welcome__title">{activeT.title}</h2>
          <p className="dash-welcome__subtitle">{activeT.subtitle}</p>
        </div>
      </section>

      <section aria-labelledby="checkin-title">
        <h3 id="checkin-title" className="dash-section-title">
          {activeT.checkinTitle}
        </h3>
        <Card>
          {!hasUser ? (
            <EmptyState
              title={activeT.profileNeededTitle}
              description={activeT.profileNeededDesc}
            />
          ) : loading ? (
            <LoadingState label={activeT.loading} />
          ) : error ? (
            <ErrorState
              title={activeT.loadError}
              onRetry={load}
              retryLabel={activeT.retry}
            />
          ) : (
            <div className="care-checkin">
              <p className="care-date">
                {activeT.dateLabel}: <strong>{today}</strong>
              </p>

              <fieldset className="care-mood">
                <legend className="care-mood__legend">{activeT.moodLabel}</legend>
                <div className="care-mood__options">
                  {MOODS.map((m) => {
                    const selected = mood === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        className={"care-mood__option" + (selected ? " is-selected" : "")}
                        aria-pressed={selected}
                        onClick={() => setMood(m.value)}
                      >
                        <span className="care-mood__icon" aria-hidden="true">
                          {m.icon}
                        </span>
                        <span className="care-mood__label">{m.label[lang]}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="care-note">
                <label className="care-note__label" htmlFor="care-note">
                  {activeT.noteLabel}
                </label>
                <textarea
                  id="care-note"
                  className="care-note__input"
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={activeT.notePlaceholder}
                />
              </div>

              {feedback && (
                <div role="status">
                  <StatusBadge
                    variant={feedback.type === "error" ? "danger" : "success"}
                  >
                    {feedback.text}
                  </StatusBadge>
                </div>
              )}

              <div>
                <Button variant="primary" onClick={save} disabled={saving}>
                  {saving ? activeT.saving : activeT.save}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </section>

      <section aria-labelledby="exercise-title">
        <h3 id="exercise-title" className="dash-section-title">
          {activeT.exerciseTitle}
        </h3>
        <ExerciseSection lang={lang} />
      </section>

      <section aria-labelledby="blood-pressure-title">
        <h3 id="blood-pressure-title" className="dash-section-title">
          {activeT.bloodPressureTitle}
        </h3>
        <BloodPressureSection lang={lang} />
      </section>
    </div>
  );
}