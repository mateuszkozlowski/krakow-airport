import apk from "../../../public/pobierz/wersja.json";

// The app reads wersja.json once a day, so it must always describe the APK that lies next to it.
// A new version means replacing both files. Change this file only when the app reaches Google Play.
export const appRelease = {
  /** "apk": the file from this site. "play": the button leads to Google Play. */
  channel: "apk" as "apk" | "play",
  version: apk.versionName,
  size: `${(apk.size / 1e6).toFixed(1).replace(".", ",")}\u00a0MB`,
  file: `/pobierz/krk-flights.apk?v=${apk.versionCode}`,
  play: "https://play.google.com/store/apps/details?id=flights.krk.app",
};
