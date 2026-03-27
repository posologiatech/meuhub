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
          <Route path="professional" element={<ProfessionalPortal />} />
          <Route path="pricing" element={<Pricing />} />
          <Route path="docs" element={<Docs />} />
          <Route path="admin" element={<Admin />} />
          <Route path="lgpd" element={<LgpdDashboard />} />
          <Route path="api-docs" element={<ApiDocs />} />
          <Route path="analytics" element={<PopulationAnalytics />} />
          <Route path="integrations/:type" element={<HealthIntegration />} />
          {/* Clinical features */}
          <Route path="clinic-agenda" element={<ClinicAgenda />} />
          <Route path="clinic-queue" element={<ClinicQueue />} />
          <Route path="digital-prescription" element={<DigitalPrescription />} />
          <Route path="medical-record" element={<MedicalRecord />} />
          <Route path="calculators" element={<ClinicalCalculators />} />
          <Route path="clinical-documents" element={<ClinicalDocuments />} />
          <Route path="waiting-list" element={<WaitingList />} />
          {/* Hospital features */}
          <Route path="bed-management" element={<BedManagement />} />
          <Route path="multi-unit" element={<MultiUnit />} />
          <Route path="hospital-dashboard" element={<HospitalDashboard />} />
          {/* Insurer features */}
          <Route path="beneficiaries" element={<BeneficiaryManagement />} />
          <Route path="tiss-auth" element={<TISSAuthorization />} />
          <Route path="audit" element={<AuditPanel />} />
          <Route path="provider-network" element={<ProviderNetwork />} />
          <Route path="*" element={<Navigate to="/health" replace />} />
        </Routes>
      </HealthLayout>
    </PatientProvider>
  );
}
