import React, { useState } from "react";

import HomeScreen from "./screens/HomeScreen";
import HealthScreen from "./screens/HealthScreen";
import AppLayout from "./components/layout/AppLayout";
import DailyCareScreen from "./screens/DailyCareScreen";
import HistoryScreen from "./screens/HistoryScreen";
import { LayoutDashboard, HeartPulse, Activity, History } from "lucide-react";

const NAV_ITEMS = [
  { id: "home", icon: LayoutDashboard, label: { en: "Dashboard", ko: "대시보드" } },
  { id: "health", icon: HeartPulse, label: { en: "Health", ko: "건강" } },
  { id: "care", icon: Activity, label: { en: "Daily Care", ko: "일상 돌봄" } },
  { id: "history", icon: History, label: { en: "History", ko: "이력" } },
];

function App() {
  const [screen, setScreen] = useState("home");

  return (
    <AppLayout items={NAV_ITEMS} active={screen} onNavigate={setScreen}>
      {screen === "home" && <HomeScreen onNavigate={setScreen} />}
      {screen === "health" && <HealthScreen />}
      {screen === "care" && <DailyCareScreen />}
      {screen === "history" && <HistoryScreen />}
    </AppLayout>
  );
}

export default App;