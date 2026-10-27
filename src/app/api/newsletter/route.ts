import { z } from "zod";
import { subscribe, consume } from "@/lib/newsletter";
import { origin, limit, hash, boundedText } from "@/lib/security";
import { channels } from "@/lib/channels";
import { topics } from "@/lib/catalog";
import { signupEnabled } from "@/lib/release-controls";
const schema = z.object({
  email: z.email().max(254),
  topics: z
    .array(z.string().refine((s) => topics.includes(s)))
    .min(1)
    .max(7),
  marketing: z.boolean(),
  website: z.string().max(0),
  channel: z.enum(channels).default("direct"),
  campaign: z.union([z.uuid(), z.literal("")]).default(""),
  release: z.boolean().default(false),
  pricing: z.boolean().default(false),
});
export async function POST(req: Request) {
  try {
    origin(req);
    if (!signupEnabled())
      return Response.json(
        { error: "Signup collection is currently disabled." },
        { status: 503 },
      );
    if (Number(req.headers.get("content-length")) > 4096)
      return Response.json({ error: "Request too large" }, { status: 413 });
    const raw = await boundedText(req, 4096);
    if (raw.length > 4096) throw new Error("Too large");
    const data = schema.parse(JSON.parse(raw));
    await limit("subscribe-global", 100);
    await limit("signup:" + hash(data.email.toLowerCase()), 3);
    await subscribe(
      data.email.trim().toLowerCase(),
      data.topics,
      data.marketing,
      data.channel,
      data.campaign,
      { release: data.release, pricing: data.pricing },
    );
    return Response.json({
      message:
        "If eligible, a confirmation email will arrive once delivery is configured.",
    });
  } catch {
    return Response.json(
      { error: "Unable to process. Check your details or try later." },
      { status: 400 },
    );
  }
}
export async function PUT(req: Request) {
  try {
    origin(req);
    const data = z
      .object({
        token: z.string().length(64),
        action: z.enum(["confirm", "unsubscribe", "preferences", "delete"]),
        topics: z
          .array(z.string().refine((s) => topics.includes(s)))
          .max(7)
          .optional(),
        marketing: z.boolean().optional(),
        release: z.boolean().optional(),
        pricing: z.boolean().optional(),
      })
      .parse(JSON.parse(await boundedText(req, 4096)));
    await limit("token:" + hash(data.token), 30);
    await consume(data.token, data.action, {
      topics: data.topics || [],
      marketing: data.marketing || false,
      release: data.release || false,
      pricing: data.pricing || false,
    });
    return Response.json({ message: "Your subscription has been updated." });
  } catch {
    return Response.json(
      { error: "Invalid, expired, or unavailable subscription link." },
      { status: 400 },
    );
  }
}
