const classNames = (...classes) => classes.filter(Boolean).join(" ");

/**
 * Button — foundation button with variants, sizes, and
 * accessible focus/disabled states. Minimum touch target ~48px.
 */
export default function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  disabled = false,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={classNames(
        "ui-button",
        `ui-button--${variant}`,
        size === "lg" && "ui-button--lg",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}