const classNames = (...classes) => classes.filter(Boolean).join(" ");

/**
 * LoadingState — accessible loading indicator with readable text.
 */
export default function LoadingState({
  label = "Loading",
  className,
  ...rest
}) {
  return (
    <div
      className={classNames("ui-loading", className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
      {...rest}
    >
      <span className="ui-spinner" aria-hidden="true" />
      <span className="ui-loading__label">{label}</span>
    </div>
  );
}