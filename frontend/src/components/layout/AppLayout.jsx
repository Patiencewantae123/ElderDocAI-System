import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import MobileNavigation from "./MobileNavigation";

function getLanguage() {
  if (typeof window === "undefined") return "ko";
  return window.localStorage.getItem("preferred_language") === "en" ? "en" : "ko";
}

/**
 * AppLayout — responsive application shell.
 * Desktop: left sidebar + top bar + scrollable main.
 * Mobile: top bar + main + fixed bottom navigation.
 */
export default function AppLayout({ items, active, onNavigate, children }) {
  const lang = getLanguage();
  const activeItem = items.find((item) => item.id === active);
  const title = activeItem ? activeItem.label[lang] : "ElderDocAI";

  return (
    <div className="app-shell">
      <Sidebar items={items} active={active} onNavigate={onNavigate} lang={lang} />
      <div className="app-main-column">
        <TopBar title={title} />
        <main className="app-main">{children}</main>
      </div>
      <MobileNavigation
        items={items}
        active={active}
        onNavigate={onNavigate}
        lang={lang}
      />
    </div>
  );
}