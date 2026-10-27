// Strict QA only: allow loopback HTTP, refuse external fetch before transport.
const database = new URL(process.env.TEST_DATABASE_URL || "http://invalid");
const active = new URL(process.env.DATABASE_URL || "http://invalid");
if (
  !["localhost", "127.0.0.1"].includes(database.hostname) ||
  !["localhost", "127.0.0.1"].includes(active.hostname) ||
  ![process.env.TEST_DATABASE_URL, process.env.TEST_RESTORE_URL].includes(
    process.env.DATABASE_URL,
  ) ||
  !["/discovery_test", "/discovery_demo_test", "/discovery_restore"].includes(
    active.pathname,
  )
)
  throw new Error(
    "Local HTTP guard requires an isolated loopback test database",
  );
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url,
  );
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1"].includes(url.hostname)
  )
    throw new Error("External HTTP disabled by strict local QA");
  return originalFetch(input, init);
};
