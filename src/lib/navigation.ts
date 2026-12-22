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

export async function logoutAndRedirect() {
  await logout();
  try {
    router.dismissAll();
  } catch {
  }
  router.replace("/");
}