import { assertContributionApproved } from "./contributions/workflow";
import { z } from "zod";
import { transaction } from "./db";
import { publicUrl } from "./security";
import { publishable } from "./content";
import { requirePublicationEnabled } from "./release-controls";
const fields = z.object({
  title: z.string().min(1).max(300),
  vendor: z.string().min(1).max(150),
  summary: z.string().min(1).max(5000),
  implications: z.string().min(1).max(5000),
  alternatives: z.string().min(1).max(5000),
  key_changes: z.string().min(1).max(5000),
  announced_at: z.iso.date(),
});
export async function editorial(
  id: string,
  action: "save" | "verify" | "publish" | "rollback",
  actor: string,
  input: unknown,
  checked = false,
  expectedVersion?: number,
) {
  if (action === "publish") requirePublicationEnabled();
  z.uuid().parse(id);
  await transaction(async (c) => {
    const row = (
      await c.query("SELECT * FROM content WHERE id=$1 FOR UPDATE", [id])
    ).rows[0];
    if (!row) throw new Error("Missing content");
    if (expectedVersion !== undefined && row.version !== expectedVersion)
      throw new Error("Revision changed; reload before saving");
    await c.query(
      "INSERT INTO revisions(content_id,snapshot,actor) VALUES($1,$2,$3)",
      [id, JSON.stringify(row), actor],
    );
    if (row.contributor_submission_id && action === "save")
      throw new Error(
        "Request a contributor revision through the contributor review workflow.",
      );
    if (row.contributor_submission_id && action === "rollback") {
      await c.query(
        "UPDATE content SET status='draft',verified_at=null,published_at=null,version=version+1 WHERE id=$1",
        [id],
      );
      await c.query(
        "UPDATE contributor_submissions SET state='changes_requested',approved_revision_id=null,approved_payload=null,version=version+1 WHERE id=$1",
        [row.contributor_submission_id],
      );
      await c.query(
        "INSERT INTO audit(actor,action,entity) VALUES($1,'rollback',$2)",
        [actor, id],
      );
      return;
    }
    if (action === "save" || action === "rollback") {
      const prior =
        action === "rollback"
          ? (
              await c.query(
                "SELECT snapshot FROM revisions WHERE content_id=$1 ORDER BY id DESC OFFSET 1 LIMIT 1",
                [id],
              )
            ).rows[0]?.snapshot
          : null;
      const data = fields.parse(
        action === "save"
          ? input
          : prior
            ? {
                ...prior,
                announced_at: new Date(prior.announced_at)
                  .toISOString()
                  .slice(0, 10),
              }
            : null,
      );
      if (new Date(data.announced_at).getTime() > Date.now())
        throw new Error("Future announcement");
      await c.query(
        "UPDATE content SET title=$2,vendor=$3,summary=$4,implications=$5,alternatives=$6,key_changes=$7,announced_at=$8,status='draft',verified_at=null,published_at=null,version=version+1 WHERE id=$1",
        [
          id,
          data.title,
          data.vendor,
          data.summary,
          data.implications,
          data.alternatives,
          data.key_changes,
          data.announced_at,
        ],
      );
      if (action === "save")
        await c.query(
          "UPDATE content_evidence SET flags=array_append(flags,$2) WHERE content_id=$1",
          [id, "Edited after generation: recheck evidence"],
        );
    }
    if (action === "verify") {
      if (row.contributor_submission_id)
        await assertContributionApproved(c, row, actor);
      else publicUrl(row.source_url);
      fields.parse({
        ...row,
        announced_at: row.announced_at
          ? new Date(row.announced_at).toISOString().slice(0, 10)
          : "",
      });
      if (!checked)
        throw new Error(
          "Explicit source, conflict and pricing review required",
        );
      await c.query(
        "UPDATE content SET status='verified',verified_at=now(),published_at=null,version=version+1 WHERE id=$1",
        [id],
      );
      await c.query(
        "UPDATE content_evidence SET flags='{}' WHERE content_id=$1",
        [id],
      );
    }
    if (action === "publish") {
      await c.query("SET LOCAL savan.release_transition='yes'");
      await assertContributionApproved(c, row, actor);
      if (!publishable(row)) throw new Error("Fresh verification required");
      const evidence = (
        await c.query(
          "SELECT flags FROM content_evidence WHERE content_id=$1",
          [id],
        )
      ).rows[0];
      if (evidence?.flags.length) throw new Error("Unresolved quality flags");
      await c.query(
        "UPDATE content SET status='published',released_snapshot=null,reader_withdrawn=false,published_at=now(),version=version+1 WHERE id=$1",
        [id],
      );
    }
    await c.query("INSERT INTO audit(actor,action,entity) VALUES($1,$2,$3)", [
      actor,
      action,
      id,
    ]);
  });
}
