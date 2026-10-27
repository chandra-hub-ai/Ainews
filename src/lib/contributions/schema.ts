import { z } from "zod";
import { isIP } from "node:net";
import { topics } from "../catalog";
import { TERMS_VERSION } from "./policy";
export const contentKinds = [
  "Analysis",
  "Opinion",
  "Blog article",
  "Tutorial",
  "Evaluation",
  "Case study",
  "Technical document",
] as const;
export const reviewerChecklist = [
  "usefulness",
  "originality",
  "sources",
  "claims",
  "conflicts",
  "promotion",
  "privacy",
  "rights",
  "ai_disclosure",
  "attribution",
] as const;
export function contributionLink(value: string) {
  const u = new URL(value);
  if (
    value.length > 2048 ||
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    isIP(u.hostname) ||
    !u.hostname.includes(".") ||
    !/^[a-z0-9.-]+$/i.test(u.hostname) ||
    /(?:^|\.)(?:localhost|local|internal)$/.test(u.hostname) ||
    /^\d+(?:\.\d+)*$/.test(u.hostname)
  )
    throw Error(
      "Use a public HTTPS reference without credentials or an IP address.",
    );
  return value;
}
const link = z.string().refine((v) => {
  try {
    contributionLink(v);
    return true;
  } catch {
    return false;
  }
}, "Unsafe reference URL");
export const profileSchema = z
  .object({
    display_name: z.string().trim().min(2).max(100),
    bio: z.string().trim().max(800),
    affiliation: z.string().trim().max(150),
    links: z.array(link).max(3),
  })
  .strict();
export const draftDocument = z
  .object({
    title: z.string().max(180),
    summary: z.string().max(600),
    body: z.string().max(30000),
    topic: z.string().max(100),
    kind: z.enum(contentKinds),
    audience: z.string().max(300),
    references: z.array(link).max(8),
    previous_url: z.union([z.literal(""), link]),
    attribution_name: z.string().max(100),
    affiliations: z.string().max(1000),
    conflicts: z.string().max(1500),
    ai_disclosure: z.string().max(1000),
    is_sponsored: z.boolean().default(false),
    rights: z.boolean(),
    terms_accepted: z.boolean(),
    terms_version: z.literal(TERMS_VERSION),
  })
  .strict()
  .superRefine((d, c) => {
    if (/!\[[^\]]*\]\s*\(|<\s*(?:img|iframe|object|embed)\b/i.test(d.body))
      c.addIssue({
        code: "custom",
        message:
          "Embedded media is unsupported. Paste text and add references separately.",
        path: ["body"],
      });
    const urls = d.body.match(/(?:https?:\/\/|www\.)\S+/g) || [];
    if (urls.length > 8)
      c.addIssue({
        code: "custom",
        message: "Too many inline links; use the reference list.",
        path: ["body"],
      });
    for (const url of urls) {
      try {
        contributionLink(url);
      } catch {
        c.addIssue({
          code: "custom",
          message: "Unsafe inline URL",
          path: ["body"],
        });
      }
    }
  });
export type ContributionDocument = z.infer<typeof draftDocument>;
export const emptyDocument: ContributionDocument = {
  title: "",
  summary: "",
  body: "",
  topic: "AI Models",
  kind: "Analysis",
  audience: "",
  references: [],
  previous_url: "",
  attribution_name: "",
  affiliations: "",
  conflicts: "",
  ai_disclosure: "",
  is_sponsored: false,
  rights: false,
  terms_accepted: false,
  terms_version: TERMS_VERSION,
};
export function submittedDocument(value: unknown) {
  const d = draftDocument.parse(value);
  const required: [keyof ContributionDocument, number][] = [
    ["title", 5],
    ["summary", 20],
    ["body", 80],
    ["audience", 5],
    ["attribution_name", 2],
    ["conflicts", 4],
    ["ai_disclosure", 4],
  ];
  for (const [key, n] of required)
    if (String(d[key]).trim().length < n)
      throw Error("Complete " + key + " before submitting.");
  if (
    !topics.includes(d.topic) ||
    !d.references.length ||
    !d.rights ||
    !d.terms_accepted
  )
    throw Error(
      "A valid topic, references, rights declaration and versioned terms acceptance are required.",
    );
  if (
    d.is_sponsored &&
    (/^none\b/i.test(d.conflicts.trim()) || d.conflicts.trim().length < 10)
  )
    throw Error(
      "Sponsored work requires a clear commercial-interest disclosure.",
    );
  return d;
}
export function publicDocument(d: ContributionDocument) {
  const { rights, terms_accepted, terms_version, ...visible } = d;
  void rights;
  void terms_accepted;
  void terms_version;
  return visible;
}
