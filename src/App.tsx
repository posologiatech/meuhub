import { useEffect, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useSiteSettings } from "@/hooks/useServices";
import { applyThemeToDOM } from "@/components/admin/ThemeEditorSection";
import { PreferencesProvider } from "@/contexts/PreferencesContext";
import Index from "./pages/Index";

const Login = lazy(() => import("./pages/Login"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Health = lazy(() => import("./pages/Health"));
const SharedView = lazy(() => import("./pages/SharedView"));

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
          <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/health/*" element={<Health />} />
              <Route path="/shared/:token" element={<SharedView />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/:id" element={<BlogPost />} />
              <Route path="/admin/senha" element={<ChangePassword />} />
              <Route path="/admin" element={<Navigate to="/health/admin" replace />} />
              <Route path="/professional" element={<Navigate to="/health/professional" replace />} />
              <Route path="/pricing" element={<Navigate to="/health/pricing" replace />} />
              <Route path="/docs" element={<Navigate to="/health/docs" replace />} />
              <Route path="/lgpd" element={<Navigate to="/health/lgpd" replace />} />
              <Route path="/api-docs" element={<Navigate to="/health/api-docs" replace />} />
              <Route path="/analytics" element={<Navigate to="/health/analytics" replace />} />
              <Route path="/org" element={<Navigate to="/health/admin" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </PreferencesProvider>
  </QueryClientProvider>
);

export default App;
