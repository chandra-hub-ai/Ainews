import { readerAccessEnabled } from "@/lib/decisions/readers";
import Link from "next/link";
import { reviewRequested } from "@/lib/review-policy";
import { decisionCandidates } from "@/lib/decisions/engine";
import Workbench from "./Workbench";
import { pageMetadata } from "@/lib/seo";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "Choose a coding workflow",
  "Define requirements, compare evidence and cost assumptions, and prepare a free decision brief.",
  "/decide",
);
export default async function Page() {
  let rows: Awaited<ReturnType<typeof decisionCandidates>> = [];
  let failed = false;
  try {
    rows = await decisionCandidates();
  } catch {
    failed = true;
  }
  return (
    <div className="page prose">
      <h1>Choose a coding workflow.</h1>
      <p className="lede">
        Understand your options, inspect the evidence, estimate the cost, and
        make an AI decision you can revisit.
      </p>
      <p>
        For developers, architects and technical founders in small engineering
        teams. Exploration and a useful export require no account.
      </p>
      {failed ? (
        <p role="alert">
          The catalog could not be loaded. <Link href="/decide">Retry</Link> or{" "}
          <Link href="/products">browse the directory</Link>. Saved decisions
          are unchanged.
        </p>
      ) : reviewRequested() ? (
        <p>
          This protected review environment is read-only. Interactive brief
          generation is unavailable here.
        </p>
      ) : rows.filter((r) => r.type === "tool").length >= 2 ? (
        <Workbench candidates={rows} canPersist={readerAccessEnabled()} />
      ) : (
        <p>
          At least two eligible packaged coding profiles are needed. No
          unreviewed or synthetic record is substituted.
        </p>
      )}
      <p>
        <Link href="/compare">Inspect alternatives first →</Link>
        {" · "}
        <Link href="/learn">Learn the concepts →</Link>
      </p>
    </div>
  );
}
