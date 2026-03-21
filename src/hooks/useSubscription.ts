import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const TIERS = {
  clinic: {
    price_id: "price_1TDOxGH9hwvGrNdU48A1HX8O",
    product_id: "prod_UBmWGMN4ZOUo6T",
  },
  enterprise: {
    price_id: "price_1TDOxnH9hwvGrNdUJXao4sPq",
    product_id: "prod_UBmW0MKPp6yw4F",
  },
};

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

const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: { maxPatients: 1, maxProfessionals: 0, hasAdvancedAI: false, hasAPI: false, hasLGPD: false, hasAnalytics: false, hasClinicFeatures: false, hasHospitalFeatures: false, hasInsurerFeatures: false, hasDigitalPrescription: false, hasClinicAgenda: false, hasClinicQueue: false, hasMultiUnit: false, hasBedManagement: false, hasTISSAuthorization: false },
  clinic: { maxPatients: 50, maxProfessionals: 3, hasAdvancedAI: true, hasAPI: false, hasLGPD: false, hasAnalytics: false, hasClinicFeatures: true, hasHospitalFeatures: false, hasInsurerFeatures: false, hasDigitalPrescription: true, hasClinicAgenda: true, hasClinicQueue: true, hasMultiUnit: false, hasBedManagement: false, hasTISSAuthorization: false },
  enterprise: { maxPatients: Infinity, maxProfessionals: Infinity, hasAdvancedAI: true, hasAPI: true, hasLGPD: true, hasAnalytics: true, hasClinicFeatures: true, hasHospitalFeatures: true, hasInsurerFeatures: true, hasDigitalPrescription: true, hasClinicAgenda: true, hasClinicQueue: true, hasMultiUnit: true, hasBedManagement: true, hasTISSAuthorization: true },
};

export function useSubscription() {
  const { user } = useAuth();
  const [plan, setPlan] = useState<PlanTier>("free");
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [trialActive, setTrialActive] = useState(false);

  const checkSubscription = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);

    try {
      // Check trial invites first
      const { data: invite } = await supabase
        .from("trial_invites")
        .select("plan_level, expires_at, accepted_at")
        .eq("email", user.email ?? "")
        .eq("is_active", true)
        .not("accepted_at", "is", null)
        .order("accepted_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (invite && new Date(invite.expires_at) > new Date()) {
        setPlan(invite.plan_level as PlanTier);
        setSubscriptionEnd(invite.expires_at);
        setTrialActive(true);
        setLoading(false);
        return;
      }

      // Check Stripe subscription
      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (!error && data?.subscribed) {
        if (data.product_id === TIERS.enterprise.product_id) setPlan("enterprise");
        else if (data.product_id === TIERS.clinic.product_id) setPlan("clinic");
        else setPlan("free");
        setSubscriptionEnd(data.subscription_end);
        setTrialActive(false);
      } else {
        setPlan("free");
        setSubscriptionEnd(null);
        setTrialActive(false);
      }
    } catch {
      setPlan("free");
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { checkSubscription(); }, [checkSubscription]);

  const limits = PLAN_LIMITS[plan];

  return { plan, limits, subscriptionEnd, loading, trialActive, refresh: checkSubscription };
}
