export const channels = [
  "direct",
  "search",
  "social",
  "email",
  "referral",
  "paid",
] as const;
export function acquisition(referrer: string, medium: string | null) {
  if (medium === "email") return "email";
  if (["cpc", "paid", "ppc"].includes(medium || "")) return "paid";
  try {
    const host = new URL(referrer).hostname;
    if (
      [
        "google.com",
        "google.co.uk",
        "google.ca",
        "google.com.au",
        "google.de",
        "bing.com",
        "duckduckgo.com",
      ].some((root) => host === root || host.endsWith("." + root))
    )
      return "search";
    if (/(^|\.)(linkedin\.com|x\.com|t\.co|reddit\.com)$/.test(host))
      return "social";
    return "referral";
  } catch {
    return "direct";
  }
}
