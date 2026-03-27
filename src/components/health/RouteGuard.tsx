import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useUserRole, ROLE_ROUTES } from "@/hooks/useUserRole";

interface RouteGuardProps {
  children: ReactNode;
}

export default function RouteGuard({ children }: RouteGuardProps) {
  const { role } = useUserRole();
  const location = useLocation();

  const allowed = ROLE_ROUTES[role];
  const currentPath = "/health" + (location.pathname.replace(/^\/health/, "") || "");

  // Check if any allowed route matches
  const isAllowed = allowed.some(route => {
    if (route === currentPath) return true;
    // Allow sub-routes (e.g. /health/integrations/fhir matches /health/integrations)
    if (currentPath.startsWith(route + "/")) return true;
    return false;
  });

  if (!isAllowed) {
    return <Navigate to="/health" replace />;
  }

  return <>{children}</>;
}
