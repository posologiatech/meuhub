import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Patient {
  id: string;
  full_name: string;
  avatar_url?: string | null;
}

interface PatientContextType {
  patients: Patient[];
  selectedPatientId: string;
  selectedPatient: Patient | null;
  setSelectedPatientId: (id: string) => void;
  refreshPatients: () => Promise<void>;
  loading: boolean;
}

const PatientContext = createContext<PatientContextType>({
  patients: [],
  selectedPatientId: "",
  selectedPatient: null,
  setSelectedPatientId: () => {},
  refreshPatients: async () => {},
  loading: true,
});

export function PatientProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    refreshPatients();
  }, [refreshPatients]);

  const selectedPatient = patients.find(p => p.id === selectedPatientId) || null;

  return (
    <PatientContext.Provider value={{ patients, selectedPatientId, selectedPatient, setSelectedPatientId, refreshPatients, loading }}>
      {children}
    </PatientContext.Provider>
  );
}

export function usePatient() {
  return useContext(PatientContext);
}
