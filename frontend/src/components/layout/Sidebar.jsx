import { Stethoscope } from "lucide-react";

export default function Sidebar({ items, active, onNavigate, lang }) {
  return (
    <aside className="app-sidebar">
      <div className="app-sidebar__brand">
        <span className="app-sidebar__logo" aria-hidden="true">
          <Stethoscope size={22} />
        </span>
        <div>
          <div className="app-sidebar__name">ElderDocAI</div>
          <div className="app-sidebar__tagline">Care Companion</div>
        </div>
      </div>
      <nav className="app-sidebar__nav" aria-label="Main navigation">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              className={`app-nav-item${isActive ? " is-active" : ""}`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label[lang]}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}