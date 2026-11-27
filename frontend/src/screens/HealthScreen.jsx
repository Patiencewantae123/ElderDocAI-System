import { HeartPulse, User } from "lucide-react";
import { Card, EmptyState } from "../components/ui";
import MedicationManager from "../components/medications/MedicationManager";
import AppointmentManager from "../components/appointments/AppointmentManager";

export default function HealthScreen() {
  const lang =
    localStorage.getItem("preferred_language") === "en" ? "en" : "ko";

  const t = {
    ko: {
      title: "나의 건강",
      subtitle: "현재 등록된 건강 및 돌봄 정보를 한눈에 확인합니다.",
      careStatus: "돌봄 상태",
      careUnavailableTitle: "돌봄 상태 정보가 없습니다",
      careUnavailableDesc:
        "AI 어시스턴트와 대화를 나누면 돌봄 상태 정보가 여기에 표시됩니다.",
      profile: "건강 프로필",
      profileEmptyTitle: "등록된 프로필이 없습니다",
      profileEmptyDesc: "대시보드에서 프로필을 등록해 주세요.",
      medications: "복용 약",
      appointments: "진료 일정",
    },
    en: {
      title: "My Health",
      subtitle: "An overview of your registered health and care information.",
      careStatus: "Care Status",
      careUnavailableTitle: "No care status information yet",
      careUnavailableDesc:
        "Care status information will appear here after you chat with the AI assistant.",
      profile: "Health Profile",
      profileEmptyTitle: "No profile registered",
      profileEmptyDesc: "Set up your profile from the Dashboard.",
      medications: "Medications",
      appointments: "Appointments",
    },
  };

  const activeT = t[lang];

  return (
    <div className="health">
      <section className="dash-welcome">
        <div className="dash-welcome__text">
          <h2 className="dash-welcome__title">{activeT.title}</h2>
          <p className="dash-welcome__subtitle">{activeT.subtitle}</p>
        </div>
      </section>

      <section aria-labelledby="care-status-title">
        <h3 id="care-status-title" className="dash-section-title">
          {activeT.careStatus}
        </h3>
        <Card flat>
          <EmptyState
            icon={<HeartPulse size={32} aria-hidden="true" />}
            title={activeT.careUnavailableTitle}
            description={activeT.careUnavailableDesc}
          />
        </Card>
      </section>

      <section aria-labelledby="profile-title">
        <h3 id="profile-title" className="dash-section-title">
          {activeT.profile}
        </h3>
        <Card flat>
          <EmptyState
            icon={<User size={32} aria-hidden="true" />}
            title={activeT.profileEmptyTitle}
            description={activeT.profileEmptyDesc}
          />
        </Card>
      </section>

      <section aria-labelledby="medications-title">
        <h3 id="medications-title" className="dash-section-title">
          {activeT.medications}
        </h3>
        <MedicationManager lang={lang} />
      </section>

      <section aria-labelledby="appointments-title">
        <h3 id="appointments-title" className="dash-section-title">
          {activeT.appointments}
        </h3>
        <AppointmentManager lang={lang} />
      </section>
    </div>
  );
}