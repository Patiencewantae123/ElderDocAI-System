const classNames = (...classes) => classes.filter(Boolean).join(" ");

/**
 * Card — consistent surface container with optional
 * header (title/subtitle) and footer.
 */
export default function Card({
  title,
  subtitle,
  footer,
  flat = false,
  className,
  children,
  ...rest
}) {
  return (
    <section
      className={classNames(
        "ui-card",
        flat && "ui-card--flat",
        className
      )}
      {...rest}
    >
      {(title || subtitle) && (
        <header className="ui-card__header">
          {title && <h3 className="ui-card__title">{title}</h3>}
          {subtitle && <p className="ui-card__subtitle">{subtitle}</p>}
        </header>
      )}
      {children}
      {footer && <footer className="ui-card__footer">{footer}</footer>}
    </section>
  );
}