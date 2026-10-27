import { notFound } from "next/navigation";
const policies: Record<string, { title: string; body: string }> = {
  privacy: {
    title: "Privacy notice — draft",
    body: "Savan LLC plans to process email addresses, selected topics, separate optional release/pricing alert choices, subscription status, and separate optional product-marketing consent to deliver requested updates. Consent actions record timestamps and policy versions. Aggregate content counts use temporary browser-tab session identifiers and acquisition categories; the server stores daily deduplication digests rather than raw session identifiers. No analytics cookies, stored IP addresses, raw referrer URLs or cross-product tracking are used. DNT and Global Privacy Control opt out. Email delivery providers receive recipient addresses. Management links permit preference changes, withdrawal and deletion; a keyed suppression hash remains to prevent accidental future delivery. Retention periods, processor agreements, applicable rights and a verified contact channel require owner review before launch.",
  },
  terms: {
    title: "Terms of use — draft",
    body: "Public content supports evaluation and does not replace vendor contracts or your own technical assessment. Capabilities and pricing can change. Sources and verification dates should be checked before purchasing. Binding terms, applicable law, intellectual-property permissions and the contact channel require owner and legal review.",
  },
  "affiliate-disclosure": {
    title: "Affiliate disclosure",
    body: "No affiliate partnerships or links are currently configured. If an approved relationship is introduced, its links and associated content must clearly disclose the relationship. Commercial compensation must not determine editorial recommendations.",
  },
  "advertising-disclosure": {
    title: "Advertising disclosure",
    body: "No display advertising, sponsorships or paid placements are currently configured. Future sponsored content must be clearly labeled and separated from independent editorial decisions.",
  },
  contact: {
    title: "Contact Savan LLC",
    body: "This platform is operated by Savan LLC. A verified public support email and appropriate business mailing address must be supplied by the owner before public launch. No home address is displayed. Newsletter and marketing delivery remain disabled until these requirements are resolved.",
  },
};
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = policies[slug];
  if (!p) notFound();
  return (
    <article className="page prose">
      <div className="eyebrow">TRUST & TRANSPARENCY</div>
      <h1>{p.title}</h1>
      <div className="notice">
        Prelaunch disclosure · Updated October 19, 2026 · Owner review required
      </div>
      <p>{p.body}</p>
    </article>
  );
}
