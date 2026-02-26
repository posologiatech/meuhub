import { Sun, Moon, Globe, LayoutTemplate } from "lucide-react";
import { usePreferences, type Locale, type LayoutStyle } from "@/contexts/PreferencesContext";
import { useTranslation } from "@/hooks/useTranslation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const languages: { id: Locale; label: string; flag: string }[] = [
  { id: "pt", label: "Português", flag: "🇧🇷" },
  { id: "en", label: "English", flag: "🇺🇸" },
  { id: "es", label: "Español", flag: "🇪🇸" },
];

const layouts: { id: LayoutStyle; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "cybernetic", label: "Cybernetic" },
  { id: "clinical", label: "Clinical" },
];

export function PreferencesControls() {
  const { theme, locale, layout, toggleTheme, setLocale, setLayout } = usePreferences();
  const { t } = useTranslation();

  const currentLang = languages.find((l) => l.id === locale);

  return (
    <div className="flex items-center gap-1">
      {/* Theme toggle */}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-muted-foreground hover:text-foreground"
        onClick={toggleTheme}
        title={t("prefs.theme")}
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </Button>

      {/* Language selector */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            title={t("prefs.language")}
          >
            <Globe className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[140px]">
          <DropdownMenuLabel className="text-xs">{t("prefs.language")}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {languages.map((lang) => (
            <DropdownMenuItem
              key={lang.id}
              onClick={() => setLocale(lang.id)}
              className={locale === lang.id ? "bg-primary/10 text-primary" : ""}
            >
              <span className="mr-2">{lang.flag}</span>
              {lang.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Layout selector */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            title={t("prefs.layout")}
          >
            <LayoutTemplate className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[140px]">
          <DropdownMenuLabel className="text-xs">{t("prefs.layout")}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {layouts.map((l) => (
            <DropdownMenuItem
              key={l.id}
              onClick={() => setLayout(l.id)}
              className={layout === l.id ? "bg-primary/10 text-primary" : ""}
            >
              {l.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
