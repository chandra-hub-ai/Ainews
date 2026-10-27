import { mkdir, writeFile } from "node:fs/promises";
import { starterBundle } from "../src/lib/offline/starter";
const directory = ".local/content-worker";
await mkdir(directory, { recursive: true, mode: 0o700 });
const bundle = await starterBundle();
const file = directory + "/retained-starter-v1.json";
await writeFile(file, JSON.stringify(bundle, null, 2) + "\n", { mode: 0o600 });
console.log(
  JSON.stringify({
    file,
    documents: bundle.documents.length,
    verification:
      "No source fetch or fresh verification; private draft gaps retained",
  }),
);
