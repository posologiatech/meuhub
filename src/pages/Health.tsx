import { useEffect, lazy, Suspense } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { PatientProvider } from "@/contexts/PatientContext";
import HealthLayout from "@/components/health/HealthLayout";
import { Loader2 } from "lucide-react";

const HealthDashboard = lazy(() => import("@/components/health/HealthDashboard"));
const PatientForm = lazy(() => import("@/components/health/PatientForm"));
const ProfessionalsList = lazy(() => import("@/components/health/ProfessionalsList"));
const AppointmentsList = lazy(() => import("@/components/health/AppointmentsList"));
const LabExams = lazy(() => import("@/components/health/LabExams"));
const ImagingExams = lazy(() => import("@/components/health/ImagingExams"));
const Prescriptions = lazy(() => import("@/components/health/Prescriptions"));
const ProfessionalPortal = lazy(() => import("@/pages/ProfessionalPortal"));
const Docs = lazy(() => import("@/pages/Docs"));
const Admin = lazy(() => import("@/pages/Admin"));
const LgpdDashboard = lazy(() => import("@/pages/LgpdDashboard"));
const ApiDocs = lazy(() => import("@/pages/ApiDocs"));
const HealthIntegration = lazy(() => import("@/pages/HealthIntegration"));
const WearableVitals = lazy(() => import("@/components/health/WearableVitals"));
const TriagePage = lazy(() => import("@/components/health/TriagePage"));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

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
        <Suspense fallback={<PageLoader />}>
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
        </Suspense>
      </HealthLayout>
    </PatientProvider>
  );
}
