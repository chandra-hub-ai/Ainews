export function operationalLog(
  event: string,
  fields: Record<string, string | number | boolean | undefined> = {},
) {
  const allowed = Object.fromEntries(
    Object.entries(fields).filter(([key]) =>
      [
        "processed",
        "inserted",
        "disabled",
        "capture",
        "durationMs",
        "success",
      ].includes(key),
    ),
  );
  console.log(
    JSON.stringify({ time: new Date().toISOString(), event, ...allowed }),
  );
}
