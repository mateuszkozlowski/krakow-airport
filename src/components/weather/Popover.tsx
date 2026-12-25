"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import type { Locale } from "@/lib/weather/model";
import { Icon } from "./Icon";
import { SheetHandle } from "./SheetHandle";
import { acquirePageScrollLock } from "./page-scroll-lock";

export function Popover({
  className,
  triggerClassName,
  contentClassName,
  trigger,
  label,
  title,
  locale,
  children,
}: {
  className?: string;
  triggerClassName?: string;
  contentClassName?: string;
  trigger: ReactNode;
  label: string;
  title: string;
  locale: Locale;
  children: ReactNode;
}) {
  const id = useId();
  const closeLabel = locale === "pl" ? "Zamknij" : "Close";
  const releaseScroll = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      releaseScroll.current?.();
      releaseScroll.current = null;
    },
    [],
  );

  return (
    <div className={className}>
      <button
        type="button"
        className={triggerClassName}
        popoverTarget={id}
        popoverTargetAction="toggle"
        data-popover-trigger
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
      >
        {trigger}
      </button>
      <div
        id={id}
        popover="auto"
        className={
          contentClassName
            ? `weather-popover ${contentClassName}`
            : "weather-popover"
        }
        role="dialog"
        aria-label={title}
        onToggle={(event) => {
          if (
            event.newState === "open" &&
            matchMedia("(max-width: 899px)").matches
          )
            releaseScroll.current ??= acquirePageScrollLock();
          else if (event.newState === "closed") {
            releaseScroll.current?.();
            releaseScroll.current = null;
          }
        }}
      >
        <SheetHandle
          onDismiss={() => document.getElementById(id)?.hidePopover()}
        />
        <div className="weather-popover-header">
          <h3>{title}</h3>
          <button
            type="button"
            className="weather-popover-close"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label={closeLabel}
            title={closeLabel}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
