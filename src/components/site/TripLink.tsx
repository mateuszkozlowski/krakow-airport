"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { withTrip } from "@/lib/trip-links";

export function TripLink({ href, ...props }: ComponentProps<typeof Link>) {
  const query = useSearchParams();
  return (
    <Link
      {...props}
      href={typeof href === "string" ? withTrip(href, query) : href}
    />
  );
}
