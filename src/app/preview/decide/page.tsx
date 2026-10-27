import { notFound } from "next/navigation";
import {
  productPreviewAllowed,
  decisionCandidates,
} from "@/lib/decisions/engine";
import Workbench from "@/app/decide/Workbench";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Synthetic coding-workflow decision preview",
  robots: { index: false, follow: false },
};
export default async function Page() {
  if (!productPreviewAllowed()) notFound();
  return (
    <div className="page prose">
      <h1>Try a synthetic decision journey</h1>
      <aside className="notice">
        <strong>SYNTHETIC LOCAL PREVIEW</strong>
        <p>
          Fictional products, capabilities and prices. No source was fetched, no
          benchmark was run, and no commercial offer exists.
        </p>
      </aside>
      <Workbench
        candidates={await decisionCandidates(true)}
        preview
        canPersist
      />
    </div>
  );
}
