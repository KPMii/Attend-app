import { router, type Href } from "expo-router";
import { logout } from "./auth";
import type { Role } from "./permissions";

const ROLE_HOME: Record<Role, Href> = {
  student: "/student",
  faculty: "/faculty",
  student_council_officer: "/faculty/student-council",
  admin: "/admin",
};

export function routeForRole(role: Role | null): Href {
  if (!role) return "/student";
  return ROLE_HOME[role] ?? "/student";
}

let logoutInFlight = false;

export async function logoutAndRedirect() {
  // Logout is triggered from confirmation dialogs; ignore repeat taps so the
  // redirect can't fire twice (or before the session is cleared).
  if (logoutInFlight) return;
  logoutInFlight = true;
  try {
    await logout();
    try {
      router.dismissAll();
    } catch {
    }
    router.replace("/");
  } finally {
    logoutInFlight = false;
  }
}