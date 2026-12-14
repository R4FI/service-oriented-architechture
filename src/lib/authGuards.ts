import { redirect } from "@tanstack/react-router";
import type { Role } from "./auth";

/** Home page for each role, used when someone opens a page meant for the other role. */
export const roleHome: Record<Role, "/assignments" | "/assignments-admin"> = {
  ADMIN: "/assignments-admin",
  WORKER: "/assignments",
};

/** `beforeLoad` for child routes that only one role may open. */
export function requireRole(role: Role) {
  return ({ context }: { context: { session: { userRole: Role } } }) => {
    if (context.session.userRole !== role) {
      throw redirect({ to: roleHome[context.session.userRole] });
    }
  };
}
