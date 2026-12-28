import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "swordfinder-theme";
const DARK_MODE_QUERY = "(prefers-color-scheme: dark)";
const LIGHT_BG_COLOR = "#ffffff";
const DARK_BG_COLOR = "#000000";

function readStoredTheme(): ThemeMode | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    return null;
  }
}

function readSystemTheme(): ThemeMode {
  return window.matchMedia(DARK_MODE_QUERY).matches ? "dark" : "light";
}

function syncThemeColorMeta(themeOverride: ThemeMode | null): void {
  const themeMetaTags = document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  for (const metaTag of themeMetaTags) {
    if (themeOverride !== null) {
      metaTag.content =
        themeOverride === "dark" ? DARK_BG_COLOR : LIGHT_BG_COLOR;
    } else {
      metaTag.content = metaTag.media.includes("dark")
        ? DARK_BG_COLOR
        : LIGHT_BG_COLOR;
    }
  }
}

function applyThemeOverride(themeOverride: ThemeMode | null): void {
  if (themeOverride) {
    document.documentElement.dataset.theme = themeOverride;
  } else {
    delete document.documentElement.dataset.theme;
  }
  syncThemeColorMeta(themeOverride);
}

export function useTheme(): { theme: ThemeMode; toggleTheme: () => void } {
  const [override, setOverride] = useState<ThemeMode | null>(readStoredTheme);
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(readSystemTheme);

  const activeTheme = override ?? systemTheme;

  useEffect(() => {
    applyThemeOverride(override);
  }, [override]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(DARK_MODE_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = activeTheme === "dark" ? "light" : "dark";
    // Return to following the OS theme whenever the user toggles back to it.
    const nextOverride = nextTheme === systemTheme ? null : nextTheme;
    setOverride(nextOverride);
    try {
      if (nextOverride === null) {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextOverride);
      }
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  }, [activeTheme, systemTheme]);

  return { theme: activeTheme, toggleTheme };
}
