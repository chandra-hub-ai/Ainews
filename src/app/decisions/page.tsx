import Link from "next/link";
import { cookies } from "next/headers";
import { readerAccessEnabled, readerSession } from "@/lib/decisions/readers";
import { ownProjects } from "@/lib/decisions/projects";
import Controls from "./Controls";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Saved decisions",
  robots: { index: false, follow: false },
};
export default async function Page() {
  if (!readerAccessEnabled())
    return (
      <div className="page prose">
        <h1>Your decision workspace</h1>
        <p>
          Explore and export a useful decision brief without an account. Private
          projects use separate reader access; onboarding and checkout remain
          closed pending owner policies.
        </p>
        <Link href="/decide">Start a coding-workflow decision →</Link>
        {" · "}
        <Link href="/plans">Review the proposed project offering →</Link>
      </div>
    );
  const raw = (await cookies()).get("reader")?.value || "";
  let reader;
  try {
    reader = await readerSession(raw);
  } catch {
    return (
      <div className="page prose">
        <h1>Reader workspace sign-in</h1>
        <p>
          Separate invited reader access. Administrator and contributor
          credentials do not grant customer access. Public registration and
          checkout are disabled.
        </p>
        <form method="post" action="/api/reader/session">
          <label>
            Reader username
            <input required name="username" autoComplete="username" />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          <button>Sign in to private projects</button>
        </form>
        <Link href="/decide">Explore and export without an account →</Link>
      </div>
    );
  }
  const projects = await ownProjects(raw);
  return (
    <div className="page prose">
      <h1>Your saved decisions</h1>
      <p>
        Signed in as {reader.username}.{" "}
        {reader.is_demo ? "SYNTHETIC LOCAL ACCOUNT. " : ""}Entitlement:{" "}
        {reader.plan === "projects_preview"
          ? "Projects preview — not a paid subscription"
          : "Free exploration and export"}
        .
      </p>
      <Controls />
      <Link href={reader.is_demo ? "/preview/decide" : "/decide"}>
        Prepare another decision →
      </Link>
      {projects.length ? (
        <ul>
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={"/decisions/" + p.id}>{p.title}</Link> · Version{" "}
              {p.version} ·{" "}
              {p.needs_review ? "Needs review" : "No queued review"}
            </li>
          ))}
        </ul>
      ) : (
        <p>
          No private projects saved. Anonymous export remains free; project
          persistence requires its server-checked preview entitlement.
        </p>
      )}
    </div>
  );
}
