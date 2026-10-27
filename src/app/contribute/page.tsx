import Link from "next/link";
import {
  contributorAccessEnabled,
  contributorFixtures,
} from "@/lib/contributions/policy";
export const metadata = { title: "Contribute — program preparation" };
export default function Page() {
  return (
    <article className="page prose">
      <p className="eyebrow">Contributor program · preparation</p>
      <h1>Share useful AI knowledge.</h1>
      <p className="lede">
        Original analysis, opinion, tutorials, tool evaluations, case studies
        and technical documents, reviewed by editors before any publication
        decision.
      </p>
      <aside className="notice">
        <strong>
          {contributorFixtures()
            ? "SYNTHETIC LOCAL WORKFLOW — not an open program"
            : "The contributor program is not open."}
        </strong>
        <p>
          No public registration or actual submissions are being accepted.
          Access is invitation-based. Reading the site does not require
          participation, newsletter signup or marketing consent.
        </p>
      </aside>
      <h2>What a useful submission includes</h2>
      <ul>
        <li>
          A clear intended audience and an original, practical contribution.
        </li>
        <li>
          References supporting factual claims, with benchmark and pricing
          limitations explained.
        </li>
        <li>
          Accurate attribution, relevant affiliations and all commercial
          interests.
        </li>
        <li>An honest rights declaration and AI-assistance disclosure.</li>
      </ul>
      <h2>How review will work</h2>
      <p>
        Save a private text draft, preview it, then submit an immutable
        revision. Editors can request changes, reject or approve that version.
        Approval does not publish it: the existing editorial verification and
        publication controls remain separate. Contributors cannot approve or
        publish their own work.
      </p>
      <p>
        Publication is discretionary. Disclosures and declarations do not
        establish ownership, accuracy, permission or verified qualifications. Do
        not submit confidential or personal information you cannot share.
      </p>
      <h2>Draft submission terms</h2>
      <p>
        Proposed scope: permission to evaluate the submitted work privately. Any
        publication license, editing permission, withdrawal process, retention
        period and attribution policy need owner review and explicit agreement
        before the program opens. No transfer of ownership or blanket
        publication rights is asserted.
      </p>
      <p>
        Terms version: contributor-draft-v1. Acceptance in the synthetic fixture
        is a workflow exercise only, not approval of legal terms for a real
        program.
      </p>
      <h2>Text only</h2>
      <p>
        Paste original text. HTML, code and Markdown-like text are shown
        literally; embedded media is unsupported. No PDF, DOCX or other file
        uploads, remote image loading, URL fetching or plagiarism service is
        available.
      </p>
      {contributorAccessEnabled() && (
        <p>
          <Link className="button" href="/contribute/workspace">
            Invited contributor workspace →
          </Link>
        </p>
      )}
      <p>
        <Link href="/">Back to reading</Link>
      </p>
    </article>
  );
}
