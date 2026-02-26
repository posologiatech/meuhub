import { Header } from "@/components/Header";
import { HeroSection } from "@/components/HeroSection";
import { ServicesSection } from "@/components/ServicesSection";
import { AboutSection } from "@/components/AboutSection";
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
        <ServicesSection />
        <AboutSection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
