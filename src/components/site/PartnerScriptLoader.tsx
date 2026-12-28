"use client";

import { useEffect } from "react";
import { partnerScript } from "@/lib/partner-script";

export function PartnerScriptLoader() {
  useEffect(() => {
    if (document.getElementById("krk-partner-script")) return;
    const script = document.createElement("script");
    script.id = "krk-partner-script";
    script.setAttribute("nowprocket", "");
    script.setAttribute("data-noptimize", "1");
    script.setAttribute("data-cfasync", "false");
    script.setAttribute("data-wpfc-render", "false");
    script.setAttribute("seraph-accel-crit", "1");
    script.setAttribute("data-no-defer", "1");
    script.setAttribute("data-cmp-ab", "2");
    script.textContent = partnerScript;
    document.head.appendChild(script);
  }, []);
  return null;
}
