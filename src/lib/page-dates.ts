import { claudeRoutes } from "./claude-routes";

// Last significant content change, shared by the sitemap and Article data.
// Update a page here only when its text changes, not on every deployment.
const other: Record<string, string> = {
  "/pl/metodologia": "2027-01-01",
  "/en/methodology": "2027-01-01",
  "/pl/ils-balice": "2026-12-30",
  "/en/ils-krakow-airport": "2026-12-30",
  "/pl/aplikacja": "2027-01-01",
  "/en/android-app": "2027-01-01",
  "/pl/prywatnosc": "2027-01-01",
  "/en/privacy": "2027-01-01",
  "/pl/poradniki": "2026-12-26",
  "/en/guides": "2026-12-26",
  "/pl/jakosc-prognozy": "2027-01-01",
  "/en/forecast-quality": "2027-01-01",
  "/pl/burza-snieg-wiatr": "2027-01-01",
  "/en/storms-snow-wind-flights": "2027-01-01",
  "/pl/parking-balice": "2027-01-01",
  "/en/krakow-airport-parking": "2027-01-01",
  "/pl/ile-wczesniej-na-lotnisku": "2027-01-01",
  "/en/how-early-krakow-airport": "2027-01-01",
  "/pl/mgla-balice": "2027-01-01",
  "/en/fog-at-krakow-airport": "2027-01-01",
};
export const updatedPages: Record<string, string> = {
  ...Object.fromEntries(
    claudeRoutes
      .filter((route) => route.kind === "guide")
      .map((route) => [route.path, "2026-12-26"]),
  ),
  ...other,
};
