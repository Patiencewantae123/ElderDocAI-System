import React, { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2, Square, RotateCcw, Stethoscope } from "lucide-react";
import { isWebGL2Available, prefersReducedMotion } from "./avatarConfig";

// three.js and the model load only when the assistant is shown.
const AvatarStage = lazy(() => import("./AvatarStage"));

const COPY = {
  en: {
    name: "Minji",
    role: "ElderDocAI Care Assistant",
    description: "3D assistant · answers are read aloud",
    speaking: "Speaking",
    listening: "Listening",
    thinking: "Thinking",
    ready: "Ready to help",
    loading: "Preparing your assistant",
    stop: "Stop speech",
    replay: "Play response again",
    stageLabel: (status) => `3D care assistant Minji. ${status}.`,
    unsupportedTitle: "3D view unavailable",
    unsupportedText: "This device or browser cannot show the 3D assistant. Chat and voice still work.",
    errorTitle: "3D assistant could not load",
    errorText: "Chat and voice still work. You can try loading the 3D view again.",
    retry: "Try again",
  },
  ko: {
    name: "민지",
    role: "엘더닥AI 돌봄 어시스턴트",
    description: "3D 어시스턴트 · 답변을 음성으로 안내합니다",
    speaking: "말하는 중",
    listening: "듣는 중",
    thinking: "생각하는 중",
    ready: "도와드릴 준비가 되었어요",
    loading: "어시스턴트를 준비하고 있어요",
    stop: "음성 정지",
    replay: "음성 다시 듣기",
    stageLabel: (status) => `3D 돌봄 어시스턴트 민지. ${status}.`,
    unsupportedTitle: "3D 화면을 표시할 수 없습니다",
    unsupportedText: "이 기기나 브라우저에서는 3D 어시스턴트를 표시할 수 없습니다. 대화와 음성 기능은 그대로 사용할 수 있습니다.",
    errorTitle: "3D 어시스턴트를 불러오지 못했습니다",
    errorText: "대화와 음성 기능은 그대로 사용할 수 있습니다. 3D 화면을 다시 불러올 수 있습니다.",
    retry: "다시 시도",
  },
};

class AvatarErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("3D assistant failed to render:", error);
    if (this.props.onError) this.props.onError(error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Shown instead of the 3D stage when WebGL2 is missing or loading fails. */
function StageNotice({ title, text, action }) {
  return (
    <div className="avatar-notice" role="note">
      <span className="avatar-notice__icon" aria-hidden="true">
        <Stethoscope size={30} />
      </span>
      <p className="avatar-notice__title">{title}</p>
      <p className="avatar-notice__text">{text}</p>
      {action}
    </div>
  );
}

function StatusPill({ mode, label }) {
  return (
    <div className={`avatar-status avatar-status--${mode}`} role="status" aria-live="polite">
      {mode === "speaking" ? (
        <span className="avatar-status__eq" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : (
        <span className="avatar-status__dot" aria-hidden="true" />
      )}
      <span>{label}</span>
      {mode === "thinking" && (
        <span className="avatar-status__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
}

/**
 * ElderDocAI 3D care assistant panel.
 *
 * @param {object}   props
 * @param {boolean}  props.isSpeaking    TTS audio is playing
 * @param {boolean}  props.isListening   speech recognition is active
 * @param {boolean}  [props.isThinking]  a question is being answered
 * @param {boolean}  [props.isUserTyping] the user is composing a question
 * @param {string}   props.response      latest assistant answer (for replay)
 * @param {"en"|"ko"} props.language
 * @param {Function} props.onSpeak       (text, language) => void
 * @param {Function} props.onStop        () => void
 * @param {object}   [props.speech]      SpeechAnimator driving lip-sync
 */
export default function AvatarView({
  isSpeaking,
  isListening,
  isThinking = false,
  isUserTyping = false,
  response,
  language,
  onSpeak,
  onStop,
  speech,
}) {
  const text = COPY[language === "en" ? "en" : "ko"];
  const supported = useMemo(() => isWebGL2Available(), []);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const [loadState, setLoadState] = useState(supported ? "loading" : "unsupported");
  const [progress, setProgress] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(true);
  const stageRef = useRef(null);

  const mode = isSpeaking
    ? "speaking"
    : isListening
    ? "listening"
    : isThinking
    ? "thinking"
    : isUserTyping
    ? "attentive"
    : "idle";
  const statusLabel =
    mode === "speaking"
      ? text.speaking
      : mode === "listening"
      ? text.listening
      : mode === "thinking"
      ? text.thinking
      : text.ready;

  // A new answer gets a small acknowledging nod and smile.
  const [reactionKey, setReactionKey] = useState(0);
  const lastResponse = useRef(response);
  useEffect(() => {
    if (response !== lastResponse.current) {
      lastResponse.current = response;
      setReactionKey((k) => k + 1);
    }
  }, [response]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(query.matches);
    if (query.addEventListener) query.addEventListener("change", onChange);
    else query.addListener(onChange);
    return () => {
      if (query.removeEventListener) query.removeEventListener("change", onChange);
      else query.removeListener(onChange);
    };
  }, []);

  // Render only while the stage is on screen.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), {
      rootMargin: "120px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lastPercent = useRef(-1);
  const handleProgress = useCallback((event) => {
    // Compressed responses have no total: keep the indeterminate bar.
    if (!event || !event.lengthComputable || !event.total) return;
    const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
    if (percent !== lastPercent.current) {
      lastPercent.current = percent;
      setProgress(percent);
    }
  }, []);
  const handleLoaded = useCallback(() => setLoadState("ready"), []);
  const handleError = useCallback(() => setLoadState("error"), []);

  const retry = () => {
    import("./AvatarStage")
      .then((m) => m.clearAvatarCache && m.clearAvatarCache())
      .catch(() => {})
      .finally(() => {
        lastPercent.current = -1;
        setProgress(null);
        setLoadState("loading");
        setAttempt((a) => a + 1);
      });
  };

  const loadingOverlay = (
    <div className="avatar-loading" role="status" aria-live="polite">
      <span className="avatar-loading__ring" aria-hidden="true" />
      <span className="avatar-loading__label">
        {text.loading}
        {progress !== null ? ` · ${progress}%` : "…"}
      </span>
      <span className="avatar-loading__bar" aria-hidden="true">
        <span
          className={progress === null ? "is-indeterminate" : ""}
          style={progress === null ? undefined : { width: `${progress}%` }}
        />
      </span>
    </div>
  );

  const errorNotice = (
    <StageNotice
      title={text.errorTitle}
      text={text.errorText}
      action={
        <button type="button" className="avatar-notice__retry" onClick={retry}>
          <RotateCcw size={18} aria-hidden="true" />
          {text.retry}
        </button>
      }
    />
  );

  return (
    <div className={`avatar-panel avatar-panel--${mode}`}>
      <div
        ref={stageRef}
        className={`avatar-stage${loadState === "ready" ? " is-ready" : ""}`}
        role="img"
        aria-label={text.stageLabel(statusLabel)}
      >
        <div className="avatar-stage__backdrop" aria-hidden="true" />
        {loadState === "unsupported" ? (
          <StageNotice title={text.unsupportedTitle} text={text.unsupportedText} />
        ) : loadState === "error" ? (
          errorNotice
        ) : (
          <AvatarErrorBoundary key={attempt} fallback={errorNotice} onError={handleError}>
            <Suspense fallback={null}>
              <AvatarStage
                state={mode}
                speech={speech}
                reactionKey={reactionKey}
                reducedMotion={reducedMotion}
                active={active}
                onProgress={handleProgress}
                onLoaded={handleLoaded}
              />
            </Suspense>
          </AvatarErrorBoundary>
        )}
        {loadState === "loading" && loadingOverlay}
        <StatusPill mode={mode} label={statusLabel} />
      </div>

      <div className="avatar-panel__info">
        <div className="avatar-panel__identity">
          <p className="avatar-panel__name">
            {text.name}
            <span className="avatar-panel__badge">AI</span>
          </p>
          <p className="avatar-panel__role">{text.role}</p>
          <p className="avatar-panel__description">{text.description}</p>
        </div>
        <button
          type="button"
          className={`avatar-panel__speak${isSpeaking ? " is-speaking" : ""}`}
          onClick={isSpeaking ? onStop : () => onSpeak && onSpeak(response, language)}
          disabled={!isSpeaking && !response}
        >
          {isSpeaking ? <Square size={18} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
          <span>{isSpeaking ? text.stop : text.replay}</span>
        </button>
      </div>
    </div>
  );
}
