import { Header } from "@/components/Header";
import { HeroSection } from "@/components/HeroSection";
import { Footer } from "@/components/Footer";
import { usePreferences } from "@/contexts/PreferencesContext";
import { CyberneticHome } from "@/components/layouts/cybernetic/CyberneticHome";
import { ClinicalHome } from "@/components/layouts/clinical/ClinicalHome";
import { FeaturesSection } from "@/components/FeaturesSection";
import { HowItWorksSection } from "@/components/HowItWorksSection";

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
        <HowItWorksSection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
