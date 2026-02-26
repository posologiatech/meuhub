import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";
export type Locale = "pt" | "en" | "es";
export type LayoutStyle = "original" | "cybernetic" | "clinical";

interface Preferences {
  theme: ThemeMode;
  locale: Locale;
  layout: LayoutStyle;
}

interface PreferencesContextValue extends Preferences {
  setTheme: (t: ThemeMode) => void;
  setLocale: (l: Locale) => void;
  setLayout: (s: LayoutStyle) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = "app_preferences";

const defaults: Preferences = { theme: "dark", locale: "pt", layout: "original" };

function load(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {}
  return defaults;
}

function save(p: Preferences) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
}

const Ctx = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(load);

  useEffect(() => {
    save(prefs);
    // Apply theme to DOM
    const root = document.documentElement;
    if (prefs.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [prefs]);

  const setTheme = (theme: ThemeMode) => setPrefs((p) => ({ ...p, theme }));
  const setLocale = (locale: Locale) => setPrefs((p) => ({ ...p, locale }));
  const setLayout = (layout: LayoutStyle) => setPrefs((p) => ({ ...p, layout }));
  const toggleTheme = () => setPrefs((p) => ({ ...p, theme: p.theme === "dark" ? "light" : "dark" }));

  return (
    <Ctx.Provider value={{ ...prefs, setTheme, setLocale, setLayout, toggleTheme }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePreferences must be used within PreferencesProvider");
  return ctx;
}
