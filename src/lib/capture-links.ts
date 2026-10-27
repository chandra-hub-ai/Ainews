// Captures are private bearer links. Only expose known same-origin lifecycle
// pages; never turn arbitrary captured content into a navigable destination.
export function captureLinks(text: string, base: string) {
  const links = new Map<string, { href: string; label: string }>();
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/g)) {
    try {
      const url = new URL(match[0]);
      if (
        url.origin !== new URL(base).origin ||
        url.username ||
        url.password ||
        url.hash ||
        !["/newsletter/manage", "/newsletter/confirm"].includes(url.pathname) ||
        !/^[a-f0-9]{64}$/.test(url.searchParams.get("token") || "") ||
        [...url.searchParams.keys()].some((key) => key !== "token") ||
        url.searchParams.getAll("token").length !== 1
      )
        continue;
      links.set(url.href, {
        href: url.href,
        label: url.pathname.endsWith("confirm")
          ? "Open local confirmation"
          : "Open local preferences / unsubscribe",
      });
    } catch {
      /* Invalid captured text is not a link. */
    }
  }
  return [...links.values()];
}
