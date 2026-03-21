import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useSiteSettings } from "@/hooks/useServices";
import { applyThemeToDOM } from "@/components/admin/ThemeEditorSection";
import { PreferencesProvider } from "@/contexts/PreferencesContext";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Admin from "./pages/Admin";
import ChangePassword from "./pages/ChangePassword";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import NotFound from "./pages/NotFound";
import Health from "./pages/Health";
import SharedView from "./pages/SharedView";
import OrgAdmin from "./pages/OrgAdmin";
import ProfessionalPortal from "./pages/ProfessionalPortal";
import Pricing from "./pages/Pricing";
import LgpdDashboard from "./pages/LgpdDashboard";
import ApiDocs from "./pages/ApiDocs";
import PopulationAnalytics from "./pages/PopulationAnalytics";
import Docs from "./pages/Docs";
const queryClient = new QueryClient();

function ThemeApplier() {
  const { data: settings } = useSiteSettings();
  useEffect(() => {
    if (settings?.theme) {
      applyThemeToDOM(settings.theme);
    }
  }, [settings]);
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <PreferencesProvider>
      <TooltipProvider>
        <ThemeApplier />
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/senha" element={<ChangePassword />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:id" element={<BlogPost />} />
            <Route path="/health/*" element={<Health />} />
            <Route path="/shared/:token" element={<SharedView />} />
            <Route path="/org" element={<OrgAdmin />} />
            <Route path="/professional" element={<ProfessionalPortal />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/lgpd" element={<LgpdDashboard />} />
            <Route path="/api-docs" element={<ApiDocs />} />
            <Route path="/analytics" element={<PopulationAnalytics />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </PreferencesProvider>
  </QueryClientProvider>
);

export default App;
