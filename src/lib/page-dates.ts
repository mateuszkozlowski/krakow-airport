import { claudeRoutes } from "./claude-routes";

// Last significant content change, shared by the sitemap and Article data.
// Update a page here only when its text changes, not on every deployment.
const other: Record<string, string> = {
  "/pl/metodologia": "2026-12-27",
  "/en/methodology": "2026-12-27",
  "/pl/ils-balice": "2026-12-27",
  "/en/ils-krakow-airport": "2026-12-27",
  "/pl/aplikacja": "2026-12-28",
  "/en/android-app": "2026-12-28",
  "/pl/prywatnosc": "2026-12-28",
  "/en/privacy": "2026-12-28",
  "/pl/poradniki": "2026-12-26",
  "/en/guides": "2026-12-26",
  "/pl/jakosc-prognozy": "2026-12-26",
  "/en/forecast-quality": "2026-12-26",
};
export const updatedPages: Record<string, string> = {
  ...Object.fromEntries(
    claudeRoutes
      .filter((route) => route.kind === "guide")
      .map((route) => [route.path, "2026-12-26"]),
  ),
  ...other,
};
