export default function TopBar({ title }) {
  return (
    <header className="app-topbar">
      <h1 className="app-topbar__title">{title}</h1>
    </header>
  );
}