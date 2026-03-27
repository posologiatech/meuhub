import { useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { PatientProvider } from "@/contexts/PatientContext";
import HealthLayout from "@/components/health/HealthLayout";
import HealthDashboard from "@/components/health/HealthDashboard";
import PatientForm from "@/components/health/PatientForm";
import ProfessionalsList from "@/components/health/ProfessionalsList";
import TeamManagement from "@/components/health/TeamManagement";
import AppointmentsList from "@/components/health/AppointmentsList";
import LabExams from "@/components/health/LabExams";
import ImagingExams from "@/components/health/ImagingExams";
import Prescriptions from "@/components/health/Prescriptions";
import ProfessionalPortal from "@/pages/ProfessionalPortal";
import Pricing from "@/pages/Pricing";
import Docs from "@/pages/Docs";
import Admin from "@/pages/Admin";
import LgpdDashboard from "@/pages/LgpdDashboard";
import ApiDocs from "@/pages/ApiDocs";
import PopulationAnalytics from "@/pages/PopulationAnalytics";
import HealthIntegration from "@/pages/HealthIntegration";
import ClinicAgenda from "@/components/health/ClinicAgenda";
import ClinicQueue from "@/components/health/ClinicQueue";
import DigitalPrescription from "@/components/health/DigitalPrescription";
import BedManagement from "@/components/health/BedManagement";
import MultiUnit from "@/components/health/MultiUnit";
import HospitalDashboard from "@/components/health/HospitalDashboard";
import BeneficiaryManagement from "@/components/health/BeneficiaryManagement";
import TISSAuthorization from "@/components/health/TISSAuthorization";
import AuditPanel from "@/components/health/AuditPanel";
import ProviderNetwork from "@/components/health/ProviderNetwork";
import TriagePage from "@/components/health/TriagePage";
import MedicalRecord from "@/components/health/MedicalRecord";
import ClinicalCalculators from "@/components/health/ClinicalCalculators";
import ClinicalDocuments from "@/components/health/ClinicalDocuments";
import WaitingList from "@/components/health/WaitingList";
import RouteGuard from "@/components/health/RouteGuard";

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

          {/* Patient routes */}
          <Route path="appointments" element={<RouteGuard><AppointmentsList /></RouteGuard>} />
          <Route path="exams" element={<RouteGuard><LabExams /></RouteGuard>} />
          <Route path="imaging" element={<RouteGuard><ImagingExams /></RouteGuard>} />
          <Route path="prescriptions" element={<RouteGuard><Prescriptions /></RouteGuard>} />
          <Route path="my-professionals" element={<RouteGuard><ProfessionalsList /></RouteGuard>} />
          <Route path="triage" element={<RouteGuard><TriagePage /></RouteGuard>} />

          {/* Professional routes */}
          <Route path="patient" element={<RouteGuard><PatientForm /></RouteGuard>} />
          <Route path="clinic-agenda" element={<RouteGuard><ClinicAgenda /></RouteGuard>} />
          <Route path="clinic-queue" element={<RouteGuard><ClinicQueue /></RouteGuard>} />
          <Route path="medical-record" element={<RouteGuard><MedicalRecord /></RouteGuard>} />
          <Route path="digital-prescription" element={<RouteGuard><DigitalPrescription /></RouteGuard>} />
          <Route path="clinical-documents" element={<RouteGuard><ClinicalDocuments /></RouteGuard>} />
          <Route path="calculators" element={<RouteGuard><ClinicalCalculators /></RouteGuard>} />

          {/* Clinic admin routes */}
          <Route path="professionals" element={<RouteGuard><TeamManagement /></RouteGuard>} />
          <Route path="waiting-list" element={<RouteGuard><WaitingList /></RouteGuard>} />
          <Route path="analytics" element={<RouteGuard><PopulationAnalytics /></RouteGuard>} />
          <Route path="lgpd" element={<RouteGuard><LgpdDashboard /></RouteGuard>} />
          <Route path="pricing" element={<RouteGuard><Pricing /></RouteGuard>} />
          <Route path="admin" element={<RouteGuard><Admin /></RouteGuard>} />
          <Route path="api-docs" element={<RouteGuard><ApiDocs /></RouteGuard>} />

          {/* Hospital / Insurer */}
          <Route path="bed-management" element={<RouteGuard><BedManagement /></RouteGuard>} />
          <Route path="multi-unit" element={<RouteGuard><MultiUnit /></RouteGuard>} />
          <Route path="hospital-dashboard" element={<RouteGuard><HospitalDashboard /></RouteGuard>} />
          <Route path="beneficiaries" element={<RouteGuard><BeneficiaryManagement /></RouteGuard>} />
          <Route path="tiss-auth" element={<RouteGuard><TISSAuthorization /></RouteGuard>} />
          <Route path="audit" element={<RouteGuard><AuditPanel /></RouteGuard>} />
          <Route path="provider-network" element={<RouteGuard><ProviderNetwork /></RouteGuard>} />

          {/* Shared */}
          <Route path="integrations/:type" element={<HealthIntegration />} />
          <Route path="professional" element={<ProfessionalPortal />} />
          <Route path="docs" element={<Docs />} />

          <Route path="*" element={<Navigate to="/health" replace />} />
        </Routes>
      </HealthLayout>
    </PatientProvider>
  );
}
