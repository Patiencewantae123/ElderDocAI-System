import Button from "./Button";

const classNames = (...classes) => classes.filter(Boolean).join(" ");

/**
 * ErrorState — clear, accessible error display with an optional
 * retry action.
 */
export default function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
  retryLabel = "Retry",
  className,
  ...rest
}) {
  return (
    <div
      className={classNames("ui-error", className)}
      role="alert"
      aria-live="assertive"
      {...rest}
    >
      <h3 className="ui-error__title">{title}</h3>
      {description && <p className="ui-error__description">{description}</p>}
      {onRetry && (
        <Button
          variant="outline"
          className="ui-error__action"
          onClick={onRetry}
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}