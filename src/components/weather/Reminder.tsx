"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { calendar } from "@/lib/weather/calendar";
import { text } from "@/lib/weather/copy";
import type { Locale, Operation } from "@/lib/weather/model";
import { Icon } from "./Icon";
import { Popover } from "./Popover";
function publicKey(value: string) {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function watchSaved(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("krk-notification-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("krk-notification-change", listener);
  };
}
function readSaved() {
  try {
    return localStorage.getItem("krk-notification");
  } catch {
    return null;
  }
}
function watchPushSupport() {
  return () => {};
}
function readPushSupport() {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
function decodeSaved(raw: string | null): { id: string; token: string } | null {
  try {
    const value = raw ? JSON.parse(raw) : null;
    return typeof value?.id === "string" && typeof value?.token === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}
export function Reminder({
  at,
  operation,
  locale,
  compact = false,
}: {
  at: string;
  operation: Operation;
  locale: Locale;
  compact?: boolean;
}) {
  const t = text[locale];
  const [config, setConfig] = useState<{
    enabled: boolean;
    publicKey?: string;
  } | null>(null);
  const pushSupported = useSyncExternalStore(
    watchPushSupport,
    readPushSupport,
    () => null,
  );
  const calendarOnly = pushSupported === false || config?.enabled === false;
  const label = calendarOnly
    ? locale === "pl"
      ? "Dodaj do kalendarza"
      : "Add to calendar"
    : compact
      ? locale === "pl"
        ? "Przypomnij mi"
        : "Remind me"
      : t.remind;
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [localSaved, setSaved] = useState<{ id: string; token: string } | null>(
    null,
  );
  const savedRaw = useSyncExternalStore(watchSaved, readSaved, () => null);
  const saved = localSaved ?? decodeSaved(savedRaw);
  useEffect(() => {
    if (pushSupported)
      void fetch("/api/notifications", { signal: AbortSignal.timeout(10000) })
        .then((r) => r.json())
        .then(setConfig)
        .catch(() => {});
  }, [pushSupported]);
  async function subscribe() {
    setBusy(true);
    setMessage("");
    try {
      if (!config?.enabled || !config.publicKey) throw new Error();
      if (
        Date.parse(at) <= Date.now() ||
        Date.parse(at) > Date.now() + 48 * 3600000
      ) {
        setMessage(t.noSlot);
        return;
      }
      // Ask in direct response to the user's click.
      if ((await Notification.requestPermission()) !== "granted")
        throw new Error();
      const registered = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const subscription =
        (await registered.pushManager.getSubscription()) ??
        (await registered.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey(config.publicKey),
        }));
      const response = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          at,
          operation,
          locale,
          replace: saved,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      setSaved(result);
      try {
        localStorage.setItem("krk-notification", JSON.stringify(result));
        window.dispatchEvent(new Event("krk-notification-change"));
      } catch {
        /* Deletion credentials remain in memory. */
      }
      setMessage(t.pushSaved);
    } catch {
      setMessage(t.pushError);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saved),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
      setSaved(null);
      try {
        localStorage.removeItem("krk-notification");
        window.dispatchEvent(new Event("krk-notification-change"));
      } catch {
        /* Optional storage. */
      }
      setMessage(
        locale === "pl" ? "Powiadomienie usunięte." : "Notification removed.",
      );
    } catch {
      setMessage(t.pushError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Popover
      className="reminder"
      triggerClassName="reminder-trigger"
      contentClassName="reminder-content"
      locale={locale}
      label={label}
      title={calendarOnly ? label : t.remind}
      trigger={
        <>
          <Icon name={calendarOnly ? "calendar" : "bell"} />
          {label}
        </>
      }
    >
      <button
        type="button"
        className="button secondary"
        onClick={() => {
          const blob = new Blob([calendar(at, operation, locale)], {
            type: "text/calendar;charset=utf-8",
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "krk-flight-reminder.ics";
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}
      >
        <Icon name="calendar" />
        {t.calendar}
      </button>
      <p className="muted small">{t.calendarNote}</p>
      {config?.enabled && pushSupported && (
        <>
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={subscribe}
          >
            {t.push}
          </button>
          <p className="muted small">{t.pushNote}</p>
        </>
      )}
      {saved && (
        <button
          type="button"
          className="button secondary"
          onClick={remove}
          disabled={busy}
        >
          {t.pushRemove}
        </button>
      )}
      <p role="status" className="status-message">
        {message}
      </p>
    </Popover>
  );
}
