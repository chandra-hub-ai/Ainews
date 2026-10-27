// Local review verification only. No provider/API/web requests beyond loopback.
const original = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const value =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost"].includes(url.hostname)
  )
    throw new Error("External HTTP disabled for local review");
  return original(input, init);
};
