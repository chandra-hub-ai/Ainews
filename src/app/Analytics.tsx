"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { acquisition } from "@/lib/channels";
export default function Analytics() {
  const path = usePathname();
  useEffect(() => {
    if (
      navigator.doNotTrack === "1" ||
      (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl ||
      path.startsWith("/admin") ||
      path.startsWith("/newsletter/")
    )
      return;
    let session: string, channel: string, campaign: string | undefined;
    try {
      session =
        sessionStorage.getItem("discovery-session") || crypto.randomUUID();
      sessionStorage.setItem("discovery-session", session);
      channel =
        sessionStorage.getItem("discovery-channel") ||
        acquisition(
          document.referrer,
          new URLSearchParams(location.search).get("utm_medium"),
        );
      sessionStorage.setItem("discovery-channel", channel);
      const candidate =
        sessionStorage.getItem("discovery-campaign") ||
        new URLSearchParams(location.search).get("utm_campaign");
      if (
        candidate &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          candidate,
        )
      ) {
        campaign = candidate;
        sessionStorage.setItem("discovery-campaign", campaign);
      }
    } catch {
      return;
    }
    const send = (event: string) =>
      fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, event, session, channel, campaign }),
        keepalive: true,
      }).catch(() => {});
    send("session");
    send("page_view");
    const t = setTimeout(() => {
      if (document.visibilityState === "visible") send("engaged");
    }, 30000);
    return () => clearTimeout(t);
  }, [path]);
  return null;
}
