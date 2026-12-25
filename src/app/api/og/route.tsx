import { ImageResponse } from "next/og";
import { getPublicWeather } from "@/lib/weather/public-snapshot";
import {
  weatherSharePreview,
  weatherShareSelection,
} from "@/lib/weather/share";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const locale = query.get("lang") === "en" ? "en" : "pl";
  if (query.get("topic") === "guides") {
    const pl = locale === "pl";
    return new ImageResponse(
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg,#102438,#193e49)",
          color: "#eaf0f8",
          padding: "64px 70px",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, color: "#7de7d4" }}>
          KRK.flights · KRAKÓW BALICE
        </div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 700 }}>
          {pl
            ? "Przed lotem i po zmianie planów"
            : "Before flying and when plans change"}
        </div>
        <div style={{ display: "flex", fontSize: 29 }}>
          {pl
            ? "Mgła · opóźnienie · odwołanie lotu"
            : "Fog · delays · cancelled flights"}
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#c4d6e5" }}>
          {pl
            ? "Poradniki dla pasażerów z Balic"
            : "Guides for Kraków Airport passengers"}
        </div>
      </div>,
      {
        width: 1200,
        height: 630,
        headers: { "Cache-Control": "public, max-age=86400" },
      },
    );
  }
  const pl = locale === "pl";
  const values = (key: string) => {
    const all = query.getAll(key);
    return all.length > 1 ? all : all[0];
  };
  const selection = weatherShareSelection({
    at: values("at"),
    operation: values("operation"),
  });
  const at = Date.parse(selection.at ?? "");
  const now = Date.now();
  const snapshot =
    at >= now && at <= now + 48 * 3600000 ? await getPublicWeather() : null;
  const preview = weatherSharePreview(snapshot, selection, locale, Date.now());
  const colors = {
    1: "#7de7d4",
    2: "#f0d477",
    3: "#ffa95c",
    4: "#ff7f98",
  };
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: "#0c1525",
        color: "#eaf0f8",
        padding: "60px 70px",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", fontSize: 28, color: "#7de7d4" }}>
        KRK.flights · KRAKÓW BALICE
      </div>
      <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>
        {preview.heading}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 60,
          fontWeight: 700,
          lineHeight: 1.1,
          gap: 20,
          color: preview.level ? colors[preview.level] : "#eaf0f8",
        }}
      >
        {preview.message}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 23,
          gap: 12,
          color: "#b8c9df",
        }}
      >
        <div style={{ display: "flex" }}>
          {preview.kind === "generic"
            ? pl
              ? "Wybierz przylot lub odlot i godzinę podróży."
              : "Choose arrival or departure and your travel time."
            : pl
              ? "Prognoza pogody · czas w Krakowie"
              : "Weather forecast · Kraków local time"}
        </div>
        <div style={{ display: "flex" }}>
          {pl
            ? "Prognoza może się zmienić. Status lotu potwierdza linia."
            : "Forecasts may change. Your airline confirms flight status."}
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control":
          preview.kind === "generic"
            ? "public, max-age=86400, s-maxage=86400"
            : "public, max-age=60, s-maxage=60",
      },
    },
  );
}
