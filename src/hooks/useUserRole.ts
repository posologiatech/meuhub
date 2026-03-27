import { useMemo } from "react";
import { usePatient } from "@/contexts/PatientContext";

export type UserRole = "patient" | "professional" | "clinic_admin";

export interface RolePermissions {
  // Clinical
  canEditRecords: boolean;
  canPrescribe: boolean;
  canAccessCalculators: boolean;
  canAccessDocuments: boolean;
  canUploadExams: boolean;
  canEditPatients: boolean;
  canRegisterPatients: boolean;
  // Agenda / Queue
  canManageAgenda: boolean;
  canManageWaitingList: boolean;
  canScheduleAppointments: boolean;
  // Clinic management
  canManageClinic: boolean;
  canManageTeam: boolean;
  canRegisterProfessionals: boolean;
  canViewAnalytics: boolean;
  // General
  readOnly: boolean;
}

const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  patient: {
    canEditRecords: false,
    canPrescribe: false,
    canAccessCalculators: false,
    canAccessDocuments: false,
    canUploadExams: false,
    canEditPatients: false,
    canRegisterPatients: false,
    canManageAgenda: false,
    canManageWaitingList: false,
    canScheduleAppointments: true,
    canManageClinic: false,
    canManageTeam: false,
    canRegisterProfessionals: false,
    canViewAnalytics: false,
    readOnly: true,
  },
  professional: {
    canEditRecords: true,
    canPrescribe: true,
    canAccessCalculators: true,
    canAccessDocuments: true,
    canUploadExams: true,
    canEditPatients: true,
    canRegisterPatients: true,
    canManageAgenda: true,
    canManageWaitingList: false,
    canScheduleAppointments: true,
    canManageClinic: false,
    canManageTeam: false,
    canRegisterProfessionals: false,
    canViewAnalytics: false,
    readOnly: false,
  },
  clinic_admin: {
    canEditRecords: false,
    canPrescribe: false,
    canAccessCalculators: false,
    canAccessDocuments: false,
    canUploadExams: false,
    canEditPatients: false,
    canRegisterPatients: false,
    canManageAgenda: false,
    canManageWaitingList: true,
    canScheduleAppointments: false,
    canManageClinic: true,
    canManageTeam: true,
    canRegisterProfessionals: true,
    canViewAnalytics: true,
    readOnly: false,
  },
};

// Which routes each role can access
export const ROLE_ROUTES: Record<UserRole, string[]> = {
  patient: [
    "/health",
    "/health/appointments",
    "/health/exams",
    "/health/imaging",
    "/health/prescriptions",
    "/health/my-professionals",
    "/health/triage",
  ],
  professional: [
    "/health",
    "/health/clinic-agenda",
    "/health/clinic-queue",
    "/health/medical-record",
    "/health/digital-prescription",
    "/health/patient",
    "/health/clinical-documents",
    "/health/calculators",
    "/health/exams",
    "/health/imaging",
    "/health/triage",
  ],
  clinic_admin: [
    "/health",
    "/health/professionals",
    "/health/waiting-list",
    "/health/analytics",
    "/health/lgpd",
    "/health/pricing",
    "/health/admin",
    "/health/api-docs",
    "/health/org-admin",
    "/health/bed-management",
    "/health/multi-unit",
    "/health/hospital-dashboard",
    "/health/beneficiaries",
    "/health/tiss-auth",
    "/health/audit",
    "/health/provider-network",
  ],
};

export function useUserRole() {
  const { isOrgUser, userOrg, userProfile } = usePatient();

  const role: UserRole = useMemo(() => {
    // Check profile override first
    const profileType = (userProfile as any)?.user_type;
    if (profileType && ["patient", "professional", "clinic_admin"].includes(profileType)) {
      return profileType as UserRole;
    }

    // Derive from org membership
    if (isOrgUser && userOrg) {
      if (userOrg.role === "owner" || userOrg.role === "admin") return "clinic_admin";
      if (userOrg.role === "professional") return "professional";
    }

    return "patient";
  }, [isOrgUser, userOrg, userProfile]);

  const permissions = ROLE_PERMISSIONS[role];
  const allowedRoutes = ROLE_ROUTES[role];

  return { role, permissions, allowedRoutes };
}
