import { Header } from "@/components/Header";
import { HeroSection } from "@/components/HeroSection";
import { FeaturesSection } from "@/components/FeaturesSection";
import { IntegrationsSection } from "@/components/IntegrationsSection";
import { HowItWorksSection } from "@/components/HowItWorksSection";
import { BlogPreviewSection } from "@/components/BlogPreviewSection";
import { Footer } from "@/components/Footer";
import { usePreferences } from "@/contexts/PreferencesContext";
import { CyberneticHome } from "@/components/layouts/cybernetic/CyberneticHome";
import { ClinicalHome } from "@/components/layouts/clinical/ClinicalHome";

const Index = () => {
  const { layout } = usePreferences();

  if (layout === "cybernetic") return <CyberneticHome />;
  if (layout === "clinical") return <ClinicalHome />;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <HeroSection />
        <FeaturesSection />
        <IntegrationsSection />
        <HowItWorksSection />
        <BlogPreviewSection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
