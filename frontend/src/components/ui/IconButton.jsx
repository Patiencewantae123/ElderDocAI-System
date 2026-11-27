const classNames = (...classes) => classes.filter(Boolean).join(" ");

/**
 * IconButton — accessible icon-only button with a required
 * accessible label (rendered as aria-label + tooltip title).
 */
export default function IconButton({
  label,
  variant = "ghost",
  className,
  type = "button",
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={classNames(
        "ui-icon-button",
        `ui-icon-button--${variant}`,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}