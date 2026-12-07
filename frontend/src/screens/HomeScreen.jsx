import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  Search,
  Languages,
  Heart,
  Pill,
  PhoneCall,
  SunMedium,
  Send,
  MessageCircle,
} from "lucide-react";
import AvatarView from "../components/digital_human/AvatarView";
import { createSpeechAnimator } from "../components/digital_human/animation/lipSync";
import { pickAssistantVoice } from "../components/voice_interface/voiceSelection";
import UserProfileCard from "../components/profile/UserProfileCard";
import { askCareBuddy, getUserMedications } from "../services/ragApi";
import { getReminders } from "../services/reminderApi";
import ReminderList from "../components/reminders/ReminderList";
import {
  Button,
  Card,
  StatusBadge,
  IconButton,
  LoadingState,
  EmptyState,
} from "../components/ui";

export default function HomeScreen({ onNavigate }) {
  const [showProfile, setShowProfile] = useState(false);
  const [lang, setLang] = useState(() =>
    localStorage.getItem("preferred_language") === "en" ? "en" : "ko"
  );
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState(() =>
    localStorage.getItem("preferred_language") === "en"
      ? "Hello! How has your day been? Feel free to talk to me about anything."
      : "안녕하세요 어르신! 오늘 하루는 어떠셨나요? 식사나 약 챙겨 드셨는지 궁금해요."
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [voices, setVoices] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [remindersLoading, setRemindersLoading] = useState(true);
  const [remindersError, setRemindersError] = useState(false);
  const [messages, setMessages] = useState([]);
  const [sources, setSources] = useState([]);
  const [careState, setCareState] = useState({
    state: "stable",
    confidence: null,
    transition: null,
    source: "initial",
  });

  const speechRequestId = useRef(0);
  const inputRef = useRef(null);
  const messageIdRef = useRef(0);
  // Drives the 3D assistant's lip-sync from the spoken text.
  const avatarSpeechRef = useRef(null);
  if (avatarSpeechRef.current === null) {
    avatarSpeechRef.current = createSpeechAnimator();
  }
  const avatarSpeech = avatarSpeechRef.current;

  const t = {
    ko: {
      subtitle: "돌봄 상태를 이해하고 상황에 맞는 도움을 제공합니다",
      placeholder: "예: 오늘 몸이 좀 피곤한 것 같아요 / 약을 먹어도 될까요?",
      searchBtn: "말 걸기",
      micBtn: "음성",
      defaultAnswer: "안녕하세요 어르신! 오늘 하루는 어떠셨나요?",
      buttonLabel: "English",
      medsBtn: "약 복용",
      checkinBtn: "오늘 안부",
      sosBtn: "긴급 도움",
      medsMsg: "오늘 복용하실 약을 확인해 드릴게요.",
      checkinMsg: "오늘 컨디션은 어떠신가요? 불편한 점이 있다면 말씀해 주세요.",
      sosMsg: "긴급 도움 요청을 확인했습니다.",
      profileBtn: "프로필",
      speechUnsupported: "이 브라우저에서는 음성 인식이 지원되지 않습니다.",
      noMedications: "등록된 복용 약이 없습니다.",
      medicationIntro: "복용하실 약은 다음과 같습니다:\n\n",
      medicationAt: " 시간",
      medicationLoadError: "복용 약 정보를 불러올 수 없습니다.",
      careStateTitle: "돌봄 상태",
      careNote:
        "현재 돌봄 상태는 실제 입력 정보를 바탕으로 산출된 참고용 정보이며 진단이나 의학적 위험 예측이 아닙니다.",
      stable: "안정 상태",
      lowActivity: "활동 낮음",
      moderateActivity: "활동 보통",
      highActivity: "활동 높음",
      noData: "데이터 없음",
      transition: "최근 상태 변화",
      confidence: "상태 신뢰도",
      quickActions: "빠른 실행",
      askAction: "질문하기",
      aiAssistant: "AI 어시스턴트",
      thinking: "답변을 준비하고 있어요…",
      today: "알림",
      emptyRemindersTitle: "오늘 예정된 알림이 없습니다",
      emptyRemindersDesc: "복용 약이나 진료 일정을 등록하면 여기에 표시됩니다.",
      sendBtn: "보내기",
      youLabel: "나",
      aiLabel: "엘더닥AI",
      listening: "듣는 중…",
      speaking: "말하는 중…",
      assistantEmptyTitle: "대화를 시작해 보세요",
      assistantEmptyDesc: "건강이나 돌봄에 대해 궁금한 점을 질문해 주세요.",
      example1: "건강 문서를 설명해 주세요",
      example2: "약을 먹을 때 주의할 점이 있나요?",
      example3: "건강 정보를 이해하도록 도와주세요",
      sourcesTitle: "참고 자료",
    },
    en: {
      subtitle: "Understands your care state and adapts assistance accordingly",
      placeholder: "e.g., I feel tired today / Can I take my medicine?",
      searchBtn: "Talk",
      micBtn: "Voice",
      defaultAnswer: "Hello! How has your day been?",
      buttonLabel: "한국어",
      medsBtn: "Medication",
      checkinBtn: "Daily Check-in",
      sosBtn: "Emergency",
      medsMsg: "Let me check your medication schedule.",
      checkinMsg:
        "How are you feeling today? Please tell me if anything feels uncomfortable.",
      sosMsg: "I have registered your request for emergency assistance.",
      profileBtn: "Profile",
      speechUnsupported: "Speech recognition is not supported in this browser.",
      noMedications: "No medications were found.",
      medicationIntro: "Your medications are:\n\n",
      medicationAt: " at ",
      medicationLoadError: "Unable to load medications.",
      careStateTitle: "Care Status",
      careNote:
        "This care state is a non-clinical reference computed from current inputs; it is not a diagnosis or a medical risk prediction.",
      stable: "Stable",
      lowActivity: "Low activity",
      moderateActivity: "Moderate activity",
      highActivity: "High activity",
      noData: "No data",
      transition: "Recent State Change",
      confidence: "State Confidence",
      quickActions: "Quick Actions",
      askAction: "Ask",
      aiAssistant: "AI Assistant",
      thinking: "Preparing your answer…",
      today: "Reminders",
      emptyRemindersTitle: "No reminders for today",
      emptyRemindersDesc: "Add medications or appointments to see them here.",
      sendBtn: "Send",
      youLabel: "You",
      aiLabel: "ElderDocAI",
      listening: "Listening…",
      speaking: "Speaking…",
      assistantEmptyTitle: "Start a conversation",
      assistantEmptyDesc: "Ask about your health or care questions.",
      example1: "Can you explain this health document?",
      example2: "What should I remember about my medication?",
      example3: "Help me understand my health information",
      sourcesTitle: "Sources",
    },
  };

  const activeT = t[lang];

  useEffect(() => {
    localStorage.setItem("preferred_language", lang);
  }, [lang]);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return undefined;
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if (window.speechSynthesis.onvoiceschanged === loadVoices) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const loadReminders = async () => {
    setRemindersLoading(true);
    setRemindersError(false);
    try {
      const data = await getReminders();
      setReminders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setRemindersError(true);
    } finally {
      setRemindersLoading(false);
    }
  };

  useEffect(() => {
    loadReminders();
  }, []);

  const stopSpeech = () => {
    speechRequestId.current += 1;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    avatarSpeech.end();
    setIsSpeaking(false);
  };

  const speakResponse = (textToSpeak, targetLang = lang) => {
    if (!textToSpeak) return;
    if (!("speechSynthesis" in window)) return;
    const requestId = speechRequestId.current + 1;
    speechRequestId.current = requestId;
    window.speechSynthesis.cancel();
    const text = textToSpeak || t[targetLang].defaultAnswer;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang === "ko" ? "ko-KR" : "en-US";
    utterance.rate = 0.85;
    // The assistant is a woman: use a female voice for the language.
    const { voice, female } = pickAssistantVoice(voices, targetLang);
    if (voice) {
      utterance.voice = voice;
      // Only male/unknown voices installed for this language: lighten the pitch.
      if (!female) utterance.pitch = 1.15;
    }
    utterance.onstart = () => {
      if (speechRequestId.current !== requestId) return;
      avatarSpeech.begin(text, { lang: targetLang, rate: utterance.rate });
      setIsSpeaking(true);
    };
    utterance.onboundary = (event) => {
      if (speechRequestId.current === requestId) avatarSpeech.boundary(event.charIndex);
    };
    utterance.onend = () => {
      if (speechRequestId.current !== requestId) return;
      avatarSpeech.end();
      setIsSpeaking(false);
    };
    utterance.onerror = () => {
      if (speechRequestId.current !== requestId) return;
      avatarSpeech.end();
      setIsSpeaking(false);
    };
    window.speechSynthesis.speak(utterance);
  };

  const appendUserMessage = (text) => {
    messageIdRef.current += 1;
    setMessages((prev) => [
      ...prev,
      { id: messageIdRef.current, role: "user", content: text },
    ]);
  };

  const appendAssistantMessage = (text) => {
    messageIdRef.current += 1;
    setMessages((prev) => [
      ...prev,
      { id: messageIdRef.current, role: "assistant", content: text },
    ]);
    setResponse(text);
    speakResponse(text, lang);
  };

  const updateCareState = (data) => {
    if (!data || !data.care_context) return;

    const careState = data.care_context.care_state;
    if (!careState || typeof careState !== "object") return;

    const nextState =
      careState.state || careState.current_state || careState.label;
    if (!nextState) return;

    const confidence = careState.overall_score ?? careState.confidence ?? null;

    let transition = null;
    if (data.care_context.transition) {
      transition =
        data.care_context.transition.type ||
        data.care_context.transition.direction ||
        null;
    }

    setCareState({
      state: String(nextState).toLowerCase(),
      confidence,
      transition,
      source: "backend",
    });
  };

  const getCareStateLabel = () => {
    const state = (careState.state || "").toLowerCase();
    switch (state) {
      case "high_activity":
        return activeT.highActivity;
      case "moderate_activity":
        return activeT.moderateActivity;
      case "low_activity":
        return activeT.lowActivity;
      case "no_data":
        return activeT.noData;
      case "stable":
        return activeT.stable;
      default:
        return activeT.noData;
    }
  };

  const getCareStateVariant = () => {
    const state = (careState.state || "").toLowerCase();
    switch (state) {
      case "high_activity":
        return "warning";
      case "moderate_activity":
      case "low_activity":
        return "information";
      case "stable":
        return "success";
      default:
        return "neutral";
    }
  };

  const toggleLanguage = () => {
    const nextLang = lang === "ko" ? "en" : "ko";
    const nextGreeting = t[nextLang].defaultAnswer;
    setLang(nextLang);
    setResponse(nextGreeting);
    speakResponse(nextGreeting, nextLang);
  };

  const handleAction = async (action) => {
    if (action === "medication") {
      try {
        const userId = Number(localStorage.getItem("user_id"));
        if (!Number.isInteger(userId) || userId <= 0) {
          throw new Error("Profile required.");
        }
        const medications = await getUserMedications(userId);
        if (medications.length === 0) {
          appendAssistantMessage(activeT.noMedications);
          return;
        }
        let reminder = activeT.medicationIntro;
        medications.forEach((med) => {
          reminder += `• ${med.medicine_name}`;
          if (med.dosage) reminder += ` (${med.dosage})`;
          if (med.time) reminder += `${activeT.medicationAt}${med.time}`;
          reminder += "\n";
        });
        appendAssistantMessage(reminder);
      } catch (err) {
        console.error(err);
        appendAssistantMessage(activeT.medicationLoadError);
      }
      return;
    }
    if (action === "checkin") {
      appendAssistantMessage(activeT.checkinMsg);
      return;
    }
    if (action === "sos") {
      appendAssistantMessage(activeT.sosMsg);
    }
  };

  const handleSearch = async () => {
    if (isThinking) return;
    const trimmed = query.trim();
    const userQuestion = trimmed || activeT.defaultAnswer;
    if (trimmed) appendUserMessage(trimmed);
    setQuery("");
    setIsThinking(true);
    try {
      const savedUserId = Number(localStorage.getItem("user_id"));
      const data = await askCareBuddy(
        userQuestion,
        Number.isInteger(savedUserId) && savedUserId > 0 ? savedUserId : null,
        null,
        [],
        lang
      );
      const answer = data.answer ? String(data.answer) : activeT.defaultAnswer;
      appendAssistantMessage(answer);
      setSources(Array.isArray(data.sources) ? data.sources : []);
      updateCareState(data);
    } catch (err) {
      console.error("CareBuddy error:", err);
      appendAssistantMessage(activeT.defaultAnswer);
    } finally {
      setIsThinking(false);
    }
  };

  const handleMic = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert(activeT.speechUnsupported);
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = lang === "ko" ? "ko-KR" : "en-US";
    rec.onstart = () => setIsListening(true);
    rec.onresult = (e) => setQuery(e.results[0][0].transcript);
    rec.onend = () => setIsListening(false);
    rec.onerror = (error) => {
      console.error("Speech recognition error:", error);
      setIsListening(false);
    };
    rec.start();
  };

  const handleAsk = () => {
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (lang === "ko") {
      if (hour < 12) return "좋은 아침입니다";
      if (hour < 18) return "좋은 오후입니다";
      return "좋은 저녁입니다";
    }
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const dateText = new Date().toLocaleDateString(
    lang === "ko" ? "ko-KR" : "en-US",
    { weekday: "long", year: "numeric", month: "long", day: "numeric" }
  );

  return (
    <div className="dash">
      <section className="dash-welcome">
        <div className="dash-welcome__top">
          <div className="dash-welcome__text">
            <h2 className="dash-welcome__title">{getGreeting()}</h2>
            <p className="dash-welcome__subtitle">{activeT.subtitle}</p>
            <p className="dash-welcome__date">{dateText}</p>
          </div>
          <div className="dash-welcome__actions">
            <Button variant="outline" onClick={toggleLanguage}>
              <Languages size={18} aria-hidden="true" />
              {activeT.buttonLabel}
            </Button>
            <Button variant="outline" onClick={() => setShowProfile(true)}>
              <Heart size={18} aria-hidden="true" />
              {activeT.profileBtn}
            </Button>
          </div>
        </div>
        {showProfile && (
          <UserProfileCard lang={lang} onClose={() => setShowProfile(false)} />
        )}
      </section>

      <section aria-labelledby="health-title">
        <h3 id="health-title" className="dash-section-title">
          {activeT.careStateTitle}
        </h3>
        <Card flat>
          <div className="dash-health">
            <StatusBadge variant={getCareStateVariant()}>
              {getCareStateLabel()}
            </StatusBadge>
            {careState.confidence !== null && (
              <span className="dash-health__meta">
                {activeT.confidence}:{" "}
                <strong>{Math.round(Number(careState.confidence) * 100)}%</strong>
              </span>
            )}
            {careState.transition && (
              <span className="dash-health__meta">
                {activeT.transition}: {String(careState.transition)}
              </span>
            )}
            <p className="dash-health__note">{activeT.careNote}</p>
          </div>
        </Card>
      </section>

      <section aria-labelledby="quick-title">
        <h3 id="quick-title" className="dash-section-title">
          {activeT.quickActions}
        </h3>
        <div className="dash-quick-grid">
          <button type="button" className="dash-quick-action" onClick={handleAsk}>
            <Search className="dash-quick-action__icon" size={24} aria-hidden="true" />
            <span>{activeT.askAction}</span>
          </button>
          <button type="button" className="dash-quick-action" onClick={() => handleAction("medication")}>
            <Pill className="dash-quick-action__icon" size={24} aria-hidden="true" />
            <span>{activeT.medsBtn}</span>
          </button>
          <button type="button" className="dash-quick-action" onClick={() => onNavigate && onNavigate("care")}>
            <SunMedium className="dash-quick-action__icon" size={24} aria-hidden="true" />
            <span>{activeT.checkinBtn}</span>
          </button>
          <button type="button" className="dash-quick-action" onClick={() => handleAction("sos")}>
            <PhoneCall className="dash-quick-action__icon" size={24} aria-hidden="true" />
            <span>{activeT.sosBtn}</span>
          </button>
        </div>
      </section>

      <section aria-labelledby="ai-title">
        <h3 id="ai-title" className="dash-section-title">
          {activeT.aiAssistant}
        </h3>
        <Card flat>
          <div className="dash-columns">
            <AvatarView
              isSpeaking={isSpeaking}
              isListening={isListening}
              isThinking={isThinking}
              isUserTyping={query.trim().length > 0}
              response={response}
              language={lang}
              onSpeak={speakResponse}
              onStop={stopSpeech}
              speech={avatarSpeech}
            />
            <div className="dash-chat">
              {messages.length === 0 ? (
                <EmptyState
                  icon={<MessageCircle size={32} aria-hidden="true" />}
                  title={activeT.assistantEmptyTitle}
                  description={activeT.assistantEmptyDesc}
                  action={
                    <div className="dash-examples">
                      {[activeT.example1, activeT.example2, activeT.example3].map(
                        (example) => (
                          <button
                            key={example}
                            type="button"
                            className="dash-example-item"
                            onClick={() => {
                              setQuery(example);
                              if (inputRef.current) inputRef.current.focus();
                            }}
                          >
                            {example}
                          </button>
                        )
                      )}
                    </div>
                  }
                />
              ) : (
                <div className="dash-messages" aria-live="polite">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`dash-msg dash-msg--${message.role}`}
                    >
                      <div className="dash-msg__role">
                        {message.role === "user"
                          ? activeT.youLabel
                          : activeT.aiLabel}
                      </div>
                      <div className="dash-msg__content">{message.content}</div>
                    </div>
                  ))}
                  {isThinking && <LoadingState label={activeT.thinking} />}
                </div>
              )}

              {sources.length > 0 && (
                <details className="dash-sources">
                  <summary>
                    {activeT.sourcesTitle} ({sources.length})
                  </summary>
                  <ul>
                    {sources.map((source, index) => (
                      <li key={index}>{source}</li>
                    ))}
                  </ul>
                </details>
              )}

              <div className="dash-chat__status" aria-live="polite">
                {isListening
                  ? activeT.listening
                  : isSpeaking
                  ? activeT.speaking
                  : ""}
              </div>

              <div className="dash-chat__input-row">
                <input
                  ref={inputRef}
                  className="dash-chat__input"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder={activeT.placeholder}
                  aria-label={activeT.placeholder}
                  disabled={isThinking}
                />
                <Button
                  variant="primary"
                  onClick={handleSearch}
                  disabled={isThinking}
                  aria-label={activeT.sendBtn}
                >
                  <Send size={20} aria-hidden="true" />
                  {activeT.sendBtn}
                </Button>
                <IconButton label={activeT.micBtn} variant="outline" onClick={handleMic}>
                  <Mic size={20} aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section aria-labelledby="today-title">
        <h3 id="today-title" className="dash-section-title">
          {activeT.today}
        </h3>
        <ReminderList
          lang={lang}
          reminders={reminders}
          loading={remindersLoading}
          error={remindersError}
          onRetry={loadReminders}
          onManage={() => onNavigate && onNavigate("health")}
        />
      </section>
    </div>
  );
}