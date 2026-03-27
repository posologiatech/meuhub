import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Patient {
  id: string;
  full_name: string;
  avatar_url?: string | null;
}

interface UserOrg {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  role: string;
}

interface PatientContextType {
  patients: Patient[];
  selectedPatientId: string;
  selectedPatient: Patient | null;
  setSelectedPatientId: (id: string) => void;
  refreshPatients: () => Promise<void>;
  loading: boolean;
  isOrgUser: boolean;
  userOrg: UserOrg | null;
  userProfile: { display_name: string | null; avatar_url: string | null; user_type?: string | null } | null;
}

const PatientContext = createContext<PatientContextType>({
  patients: [],
  selectedPatientId: "",
  selectedPatient: null,
  setSelectedPatientId: () => {},
  refreshPatients: async () => {},
  loading: true,
  isOrgUser: false,
  userOrg: null,
  userProfile: null,
});

export function PatientProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [userOrg, setUserOrg] = useState<UserOrg | null>(null);
  const [userProfile, setUserProfile] = useState<{ display_name: string | null; avatar_url: string | null; user_type?: string | null } | null>(null);

  const isOrgUser = !!userOrg;

  const refreshPatients = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("patients")
      .select("id, full_name, avatar_url")
      .eq("user_id", user.id)
      .order("full_name", { ascending: true });
    const pats = (data as Patient[]) || [];
    setPatients(pats);
    if (pats.length > 0 && (!selectedPatientId || !pats.find(p => p.id === selectedPatientId))) {
      setSelectedPatientId(pats[0].id);
    }
    setLoading(false);
  }, [user]);

  // Fetch org membership and profile
  useEffect(() => {
    if (!user) { setUserOrg(null); setUserProfile(null); return; }

    const fetchOrgAndProfile = async () => {
      // Fetch profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("display_name, avatar_url, user_type")
        .eq("user_id", user.id)
        .maybeSingle();
      setUserProfile(profileData || null);

      // Fetch org membership
      const { data: memberData } = await supabase
        .from("org_members")
        .select("org_id, role")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();

      if (memberData?.org_id) {
        const { data: orgData } = await supabase
          .from("organizations")
          .select("id, name, slug, logo_url")
          .eq("id", memberData.org_id)
          .maybeSingle();
        if (orgData) {
          setUserOrg({ ...orgData, role: memberData.role });
        }
      } else {
        setUserOrg(null);
      }
    };

    fetchOrgAndProfile();
  }, [user]);

  useEffect(() => {
    refreshPatients();
  }, [refreshPatients]);

  const selectedPatient = patients.find(p => p.id === selectedPatientId) || null;

  return (
    <PatientContext.Provider value={{ patients, selectedPatientId, selectedPatient, setSelectedPatientId, refreshPatients, loading, isOrgUser, userOrg, userProfile }}>
      {children}
    </PatientContext.Provider>
  );
}

export function usePatient() {
  return useContext(PatientContext);
}
