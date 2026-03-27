import { useMemo } from "react";
import { usePatient } from "@/contexts/PatientContext";

export type UserRole = "patient" | "professional" | "clinic_admin";

export interface RolePermissions {
  canEditRecords: boolean;
  canPrescribe: boolean;
  canManageAgenda: boolean;
  canManageTeam: boolean;
  canViewAnalytics: boolean;
  canAccessCalculators: boolean;
  canManageWaitingList: boolean;
  canAccessDocuments: boolean;
  canUploadExams: boolean;
  canEditPatients: boolean;
  canScheduleAppointments: boolean;
  readOnly: boolean;
}

const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  patient: {
    canEditRecords: false,
    canPrescribe: false,
    canManageAgenda: false,
    canManageTeam: false,
    canViewAnalytics: false,
    canAccessCalculators: false,
    canManageWaitingList: false,
    canAccessDocuments: false,
    canUploadExams: false,
    canEditPatients: false,
    canScheduleAppointments: true,
    readOnly: true,
  },
  professional: {
    canEditRecords: true,
    canPrescribe: true,
    canManageAgenda: true,
    canManageTeam: false,
    canViewAnalytics: false,
    canAccessCalculators: true,
    canManageWaitingList: true,
    canAccessDocuments: true,
    canUploadExams: true,
    canEditPatients: true,
    canScheduleAppointments: true,
    readOnly: false,
  },
  clinic_admin: {
    canEditRecords: true,
    canPrescribe: true,
    canManageAgenda: true,
    canManageTeam: true,
    canViewAnalytics: true,
    canAccessCalculators: true,
    canManageWaitingList: true,
    canAccessDocuments: true,
    canUploadExams: true,
    canEditPatients: true,
    canScheduleAppointments: true,
    readOnly: false,
  },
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

  return { role, permissions };
}
