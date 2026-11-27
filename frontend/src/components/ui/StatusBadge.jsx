const classNames = (...classes) => classes.filter(Boolean).join(" ");

const VARIANTS = ["success", "warning", "danger", "information", "neutral"];

/**
 * StatusBadge — a status indicator that ALWAYS includes a text
 * label (never color-only). Optional decorative dot via `dot`.
 */
export default function StatusBadge({
  variant = "neutral",
  dot = true,
  className,
  children,
  ...rest
}) {
  const safeVariant = VARIANTS.includes(variant) ? variant : "neutral";

  return (
    <span
      className={classNames("ui-badge", `ui-badge--${safeVariant}`, className)}
      {...rest}
    >
      {dot && <span className="ui-badge__dot" aria-hidden="true" />}
      <span className="ui-badge__label">{children}</span>
    </span>
  );
}