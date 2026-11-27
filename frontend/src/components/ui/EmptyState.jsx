const classNames = (...classes) => classes.filter(Boolean).join(" ");

/**
 * EmptyState — reusable empty placeholder with optional icon,
 * title, description, and a single call-to-action.
 */
export default function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  ...rest
}) {
  return (
    <div className={classNames("ui-empty", className)} {...rest}>
      {icon && <div className="ui-empty__icon">{icon}</div>}
      {title && <h3 className="ui-empty__title">{title}</h3>}
      {description && <p className="ui-empty__description">{description}</p>}
      {action && <div className="ui-empty__action">{action}</div>}
    </div>
  );
}