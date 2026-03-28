export type PlanTier = "free" | "clinic" | "enterprise";

export interface PlanLimits {
  maxPatients: number;
  maxProfessionals: number;
  hasAdvancedAI: boolean;
  hasAPI: boolean;
  hasLGPD: boolean;
  hasAnalytics: boolean;
  hasClinicFeatures: boolean;
  hasHospitalFeatures: boolean;
  hasInsurerFeatures: boolean;
  hasDigitalPrescription: boolean;
  hasClinicAgenda: boolean;
  hasClinicQueue: boolean;
  hasMultiUnit: boolean;
  hasBedManagement: boolean;
  hasTISSAuthorization: boolean;
}

const ALL_UNLOCKED: PlanLimits = {
  maxPatients: Infinity,
  maxProfessionals: Infinity,
  hasAdvancedAI: true,
  hasAPI: true,
  hasLGPD: true,
  hasAnalytics: true,
  hasClinicFeatures: true,
  hasHospitalFeatures: true,
  hasInsurerFeatures: true,
  hasDigitalPrescription: true,
  hasClinicAgenda: true,
  hasClinicQueue: true,
  hasMultiUnit: true,
  hasBedManagement: true,
  hasTISSAuthorization: true,
};

export function useSubscription() {
  return {
    plan: "enterprise" as PlanTier,
    limits: ALL_UNLOCKED,
    subscriptionEnd: null,
    loading: false,
    trialActive: false,
    refresh: async () => {},
  };
}
