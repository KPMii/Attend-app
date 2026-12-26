import { useAuthStore } from "../../../stores/authStore";
import SettingsScreen from "../../components/settingsScreen";

export default function FacultySettings() {
  const authRole = useAuthStore((s) => s.role);

  return (
    <SettingsScreen
      fallbackHref={
        authRole === "student_council_officer"
          ? "/faculty/student-council"
          : "/faculty"
      }
    />
  );
}
