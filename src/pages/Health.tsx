import { useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import HealthLayout from "@/components/health/HealthLayout";
import HealthDashboard from "@/components/health/HealthDashboard";
import PatientForm from "@/components/health/PatientForm";
import ProfessionalsList from "@/components/health/ProfessionalsList";

export default function Health() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate("/login", { replace: true });
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <HealthLayout>
      <Routes>
        <Route index element={<HealthDashboard />} />
        <Route path="patient" element={<PatientForm />} />
        <Route path="professionals" element={<ProfessionalsList />} />
        <Route path="*" element={<Navigate to="/health" replace />} />
      </Routes>
    </HealthLayout>
  );
}
