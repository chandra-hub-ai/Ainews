type RecordValue = Record<string, any>;
export function editorialPriority(row: RecordValue, now = new Date()) {
  const parts: { label: string; points: number; reason: string }[] = [];
  const add = (label: string, points: number, reason: string) =>
    parts.push({ label, points, reason });
  const time = (value: unknown) =>
    value ? new Date(value as string).getTime() : NaN;
  const announcement = time(row.announced_at),
    discovered = time(row.created_at);
  const valid = Number.isFinite(announcement) && announcement <= now.getTime();
  const age = (now.getTime() - (valid ? announcement : discovered)) / 86400000;
  add(
    "Freshness",
    Number.isFinite(age) && age >= 0
      ? age <= 1
        ? 20
        : age <= 3
          ? 15
          : age <= 7
            ? 8
            : 0
      : 0,
    valid
      ? "Based on announcement date"
      : "Announcement missing, invalid or future; discovery time used if valid",
  );
  add(
    "Audience relevance",
    [
      "AI Coding Tools",
      "AI Models",
      "AI Security",
      "AI Infrastructure",
      "AI Automation",
      "AI Business Tools",
    ].includes(row.category)
      ? 15
      : 5,
    "Technical topic fit, not a popularity measure",
  );
  const text = [row.title, row.source_excerpt, row.key_changes].join(" ");
  const changes = [
    [/security|vulnerab|CVE-|permission/i, "security"],
    [/pric|billing|cost|\$\d/i, "pricing"],
    [/deprecat|discontinu|end.of.life/i, "deprecation"],
    [/availab|rollout|release/i, "availability"],
    [/capabilit|support|feature|integrat/i, "capabilities"],
  ] as const;
  const matches = changes
    .filter(([pattern]) => pattern.test(text))
    .map(([, label]) => label);
  add(
    "Material changes",
    Math.min(25, matches.length * 5),
    matches.length
      ? matches.join(", ") + " signals; each counted once"
      : "No recognized change signals",
  );
  add(
    "Source importance",
    Math.max(0, Math.min(5, Number(row.importance) || 0)) * 3,
    "Configured editorial importance; not source truth",
  );
  const fields = [
    "source_excerpt",
    "vendor",
    "summary",
    "key_changes",
    "implications",
    "alternatives",
  ];
  const complete = fields.filter((key) => String(row[key] || "").trim()).length;
  add(
    "Completeness",
    complete * 2,
    `${complete}/${fields.length} editorial fields present; presence is not verification`,
  );
  const flags = Array.isArray(row.flags) ? row.flags : [];
  add(
    "Review concerns",
    -Math.min(30, flags.length * 10),
    flags.length
      ? flags.join("; ")
      : "No recorded flags; human verification still required",
  );
  return {
    score: parts.reduce((n, p) => n + p.points, 0),
    parts,
    concerns: flags,
  };
}
export function prioritize<T extends RecordValue>(rows: T[], now = new Date()) {
  return rows
    .map((row) => ({ ...row, priority: editorialPriority(row, now) }))
    .sort(
      (a, b) =>
        Number(["draft", "verified"].includes(b.status)) -
          Number(["draft", "verified"].includes(a.status)) ||
        b.priority.score - a.priority.score ||
        (String(a.id) < String(b.id)
          ? -1
          : String(a.id) > String(b.id)
            ? 1
            : 0),
    );
}
