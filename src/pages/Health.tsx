import { useEffect } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { PatientProvider } from "@/contexts/PatientContext";
import HealthLayout from "@/components/health/HealthLayout";
import HealthDashboard from "@/components/health/HealthDashboard";
import PatientForm from "@/components/health/PatientForm";
import ProfessionalsList from "@/components/health/ProfessionalsList";
import AppointmentsList from "@/components/health/AppointmentsList";
import LabExams from "@/components/health/LabExams";
import ImagingExams from "@/components/health/ImagingExams";
import Prescriptions from "@/components/health/Prescriptions";
import ProfessionalPortal from "@/pages/ProfessionalPortal";
import Docs from "@/pages/Docs";
import Admin from "@/pages/Admin";
import LgpdDashboard from "@/pages/LgpdDashboard";
import ApiDocs from "@/pages/ApiDocs";
import HealthIntegration from "@/pages/HealthIntegration";
import WearableVitals from "@/components/health/WearableVitals";
import TriagePage from "@/components/health/TriagePage";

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
    <PatientProvider>
      <HealthLayout>
        <Routes>
          <Route index element={<HealthDashboard />} />
          <Route path="patient" element={<PatientForm />} />
          <Route path="professionals" element={<ProfessionalsList />} />
          <Route path="appointments" element={<AppointmentsList />} />
          <Route path="exams" element={<LabExams />} />
          <Route path="imaging" element={<ImagingExams />} />
          <Route path="prescriptions" element={<Prescriptions />} />
          <Route path="triage" element={<TriagePage />} />
          <Route path="vitals" element={<WearableVitals />} />
          <Route path="professional" element={<ProfessionalPortal />} />
          <Route path="docs" element={<Docs />} />
          <Route path="admin" element={<Admin />} />
          <Route path="lgpd" element={<LgpdDashboard />} />
          <Route path="api-docs" element={<ApiDocs />} />
          <Route path="integrations/:type" element={<HealthIntegration />} />
          <Route path="*" element={<Navigate to="/health" replace />} />
        </Routes>
      </HealthLayout>
    </PatientProvider>
  );
}
