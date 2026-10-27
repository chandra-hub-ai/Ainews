import {
  mkdir,
  readFile,
  writeFile,
  rename,
  stat,
  open,
  unlink,
} from "node:fs/promises";
import { resolve, join } from "node:path";
import {
  bundleSchema,
  documentDigest,
  stableId,
  priority,
  type OfflineDocument,
} from "../src/lib/offline/schema";
import { evidenceInput } from "./schema";
export const workerConfiguration = {
  mode: "offline",
  maxInputBytes: 2000000,
  maxAttempts: 3,
  maxOutputBytes: 4000000,
  externalCollection: false,
  aiDrafting: false,
  embeddings: false,
  spendingLimit: 0,
  scheduling: false,
  emergencyStop: process.env.CONTENT_WORKER_STOP === "true",
} as const;
export function prepareDrafts(value: unknown) {
  if (workerConfiguration.emergencyStop)
    throw Error("Worker emergency stop is active");
  const supplied = bundleSchema.safeParse(value);
  if (supplied.success) return supplied.data;
  const input = evidenceInput.parse(value);
  const documents: OfflineDocument[] = input.candidates.map((d) => {
    const refs = [...new Set(d.claims.map((c) => c.source))];
    const sources = input.sources.filter((s) => refs.includes(s.id));
    const gaps = [
      "Human factual verification and display-permission review required; automated citation checks are not factual verification.",
    ];
    if (!sources.length)
      gaps.push(
        "No source evidence was linked to this locally authored material.",
      );
    const claims = d.claims.map((c, i) => {
      const s = input.sources.find((s) => s.id === c.source)!;
      if (s.permission !== "allowed")
        gaps.push("Usage permission unresolved for " + s.id);
      if (!s.text.includes(c.quote))
        gaps.push(
          "Claim " +
            (i + 1) +
            " quotation is not present in its retained evidence",
        );
      return {
        id: "claim-" + (i + 1),
        text: c.text,
        sources: [c.source],
        verified_on: null,
        limitations:
          s.limitations +
          " Automated checks establish only reference/quotation consistency.",
      };
    });
    const doc: OfflineDocument = {
      id: stableId("worker:" + d.key),
      revision_id: stableId(
        "worker:" +
          d.key +
          ":" +
          documentDigest(d) +
          ":" +
          documentDigest(sources),
      ),
      previous_revision: d.previous_revision ?? null,
      kind: d.kind,
      slug: d.key,
      title: d.title,
      summary: d.summary,
      body: d.authored_body,
      topics: d.topics,
      aliases: d.aliases,
      related: d.related_keys.map((k) => stableId("worker:" + k)),
      sources: sources.map((s) => ({
        id: s.id,
        publisher: s.publisher,
        url: s.url,
        published_on: s.published_on,
        observed_on: s.observed_on,
        attribution: s.attribution,
        restrictions: s.limitations + " Usage: " + s.permission,
        excerpt: s.permission === "allowed" ? s.text : "",
      })),
      claims,
      synthetic: input.synthetic,
      gaps: [...new Set(gaps)],
      attributes: {},
      correction: "",
    };
    doc.content_hash = documentDigest(doc);
    return doc;
  });
  return bundleSchema.parse({
    schema_version: 1,
    id: stableId("worker-bundle:" + documentDigest(input)),
    title: input.synthetic
      ? "SYNTHETIC offline draft exercise"
      : "Locally supplied evidence drafts — not newly discovered or verified news",
    documents,
  });
}
async function runWorkerUnlocked(
  inputPath: string,
  command: "validate" | "dry-run" | "prepare",
  options: { directory?: string; retry?: boolean } = {},
) {
  if (workerConfiguration.emergencyStop)
    throw Error("Worker emergency stop is active");
  const source = resolve(inputPath);
  if ((await stat(source)).size > workerConfiguration.maxInputBytes)
    throw Error("Input exceeds worker bound");
  const text = await readFile(source, "utf8");
  const inputHash = documentDigest({ text });
  const directory = resolve(options.directory || ".local/content-worker");
  await mkdir(join(directory, "runs"), { recursive: true, mode: 0o700 });
  await mkdir(join(directory, "bundles"), { recursive: true, mode: 0o700 });
  const id = command + "-" + inputHash;
  const file = join(directory, "runs", id + ".json");
  let previous: any;
  try {
    previous = JSON.parse(await readFile(file, "utf8"));
  } catch {}
  if (previous?.outcome === "complete") {
    if (previous.output) {
      const output = await readFile(previous.output, "utf8");
      if (documentDigest({ text: output }) !== previous.output_hash)
        throw Error(
          "Previously completed output changed; inspect before rerunning",
        );
    }
    return { ...previous, reused: true };
  }
  if (
    previous &&
    (!options.retry || previous.attempts >= workerConfiguration.maxAttempts)
  )
    throw Error(
      "Run failed earlier; inspect its record and use --retry within the three-attempt bound",
    );
  const record: any = {
    id,
    pipeline_version: 1,
    input_hash: inputHash,
    input: source,
    command,
    attempts: (previous?.attempts || 0) + 1,
    history: [
      ...(previous?.history || []),
      ...(previous
        ? [
            {
              attempts: previous.attempts,
              outcome: previous.outcome,
              errors: previous.errors,
              finished_at: previous.finished_at,
            },
          ]
        : []),
    ],
    stages: [],
    outcome: "running",
    started_at: new Date().toISOString(),
    output: null,
    errors: [],
  };
  async function persist() {
    const temp = file + ".tmp";
    await writeFile(temp, JSON.stringify(record, null, 2) + "\n", {
      mode: 0o600,
    });
    await rename(temp, file);
  }
  await persist();
  try {
    if (workerConfiguration.emergencyStop)
      throw Error("Worker emergency stop is active");
    const value = JSON.parse(text);
    record.stages.push({
      stage: "input validated",
      at: new Date().toISOString(),
    });
    const bundle = prepareDrafts(value);
    record.stages.push({
      stage: "normalized; citation references and stable identities checked",
      at: new Date().toISOString(),
    });
    record.summary = {
      documents: bundle.documents.length,
      synthetic: bundle.documents.filter((d) => d.synthetic).length,
      unsupported: bundle.documents.filter((d) => d.gaps.length).length,
      priorities: bundle.documents
        .map((d) => ({
          id: d.id,
          reasons: priority(d),
          score: priority(d).reduce((sum, factor) => sum + factor.points, 0),
        }))
        .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)),
    };
    if (command === "prepare") {
      const output = join(directory, "bundles", inputHash + ".json");
      const body = JSON.stringify(bundle, null, 2) + "\n";
      if (Buffer.byteLength(body) > workerConfiguration.maxOutputBytes)
        throw Error("Output exceeds worker bound");
      await writeFile(output, body, { mode: 0o600 });
      record.output = output;
      record.output_hash = documentDigest({ text: body });
      record.stages.push({
        stage: "private candidate bundle written",
        at: new Date().toISOString(),
      });
    }
    record.outcome = "complete";
    record.finished_at = new Date().toISOString();
    await persist();
    return record;
  } catch (e) {
    record.outcome = "failed";
    record.finished_at = new Date().toISOString();
    record.errors = [
      "Input or processing validation failed; inspect the local input against the shared schema.",
    ];
    record.error_code =
      e instanceof SyntaxError ? "INVALID_JSON" : "VALIDATION_OR_STOP";
    await persist();
    throw Error("Worker failed; inspect local run record " + file);
  }
}

export async function runWorker(
  inputPath: string,
  command: "validate" | "dry-run" | "prepare",
  options: { directory?: string; retry?: boolean } = {},
) {
  const directory = resolve(options.directory || ".local/content-worker");
  await mkdir(join(directory, "locks"), { recursive: true, mode: 0o700 });
  const path = join(directory, "locks", documentDigest({ command }) + ".lock");
  let lock;
  try {
    lock = await open(path, "wx", 0o600);
  } catch {
    if (options.retry) {
      const previous = JSON.parse(await readFile(path, "utf8"));
      let absent = false;
      try {
        process.kill(previous.pid, 0);
      } catch (e) {
        absent = (e as NodeJS.ErrnoException).code === "ESRCH";
      }
      if (absent) {
        await unlink(path);
        lock = await open(path, "wx", 0o600);
      }
    }
    if (!lock)
      throw Error(
        "Worker input is locked; inspect its process before retrying",
      );
  }
  await lock.writeFile(JSON.stringify({ pid: process.pid }));
  try {
    return await runWorkerUnlocked(inputPath, command, options);
  } finally {
    await lock.close();
    await unlink(path);
  }
}
