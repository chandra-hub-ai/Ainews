import ComparisonCards, {
  EvidenceHelp,
} from "@/app/components/ComparisonCards";
import DataEvidence from "@/app/DataEvidence";
import { entityDetails } from "@/lib/data/store";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import Link from "next/link";
import { Breadcrumbs } from "../../Reader";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/products";
import { configured } from "@/lib/db";
import { approvedAffiliate } from "@/lib/affiliates";
import { pageMetadata } from "@/lib/seo";
import { topicSlug } from "@/lib/catalog";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const products = await catalog();
  const p = products.find((p) => p.slug === slug);
  return pageMetadata(
    p?.name || "Unavailable product",
    p?.capabilities || "This product is unavailable.",
    "/products/" + slug,
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = (await catalog()).find((p) => p.slug === slug);
  if (!p) notFound();
  const entity = p.entity_type ? await entityDetails(slug) : null;
  const affiliate = configured() ? await approvedAffiliate(p.slug) : null;
  return (
    <article className="page">
      <Breadcrumbs
        items={[
          { label: "Models & Tools", href: "/products" },
          { label: p.name },
        ]}
      />
      <h1>{p.name}</h1>
      <ComparisonCards items={[{ profile: p, entity }]} single />
      <EvidenceHelp />
      {entity && <DataEvidence entity={entity} />}
      <h2>Continue your evaluation</h2>
      <p>
        <Link href={"/topics/" + topicSlug(p.category)}>
          Related reviewed developments →
        </Link>
        {" · "}
        <Link href="/products">Explore alternatives →</Link>
        {" · "}
        <Link href={"/pricing/" + p.slug}>Pricing history →</Link>
      </p>
      {learningPreviewAllowed() && (
        <Link href="/learn/guides/evaluate-tool-evidence">
          Understand evidence · local learning draft →
        </Link>
      )}
      {affiliate ? (
        <aside>
          <p>{affiliate.disclosure}</p>
          <a href={"/go/" + affiliate.id} rel="sponsored noopener noreferrer">
            Visit approved partner link →
          </a>
        </aside>
      ) : (
        <p>No active referral link is offered for this profile.</p>
      )}
    </article>
  );
}
