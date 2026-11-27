export default function MobileNavigation({ items, active, onNavigate, lang }) {
  return (
    <nav className="app-mobile-nav" aria-label="Main navigation">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            className={`app-mobile-nav__item${isActive ? " is-active" : ""}`}
            aria-current={isActive ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <Icon size={22} aria-hidden="true" />
            <span>{item.label[lang]}</span>
          </button>
        );
      })}
    </nav>
  );
}