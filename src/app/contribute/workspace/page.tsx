import Link from "next/link";
import { cookies } from "next/headers";
import { contributor } from "@/lib/contributions/auth";
import { ownSubmissions } from "@/lib/contributions/workflow";
import {
  contributorAccessEnabled,
  contributorSubmissionsEnabled,
} from "@/lib/contributions/policy";
import ContributorControls from "../ContributorControls";
import ProfileForm from "./ProfileForm";
export const metadata = { title: "Private contributor workspace" };
export default async function Page() {
  if (!contributorAccessEnabled())
    return (
      <div className="page prose">
        <h1>Contributor access is closed</h1>
        <p>
          No contributor registration or submission collection is available.
        </p>
        <Link href="/contribute">Program information</Link>
      </div>
    );
  let user;
  try {
    user = await contributor();
  } catch {}
  if (!user)
    return (
      <div className="page prose">
        <h1>Contributor sign-in</h1>
        <p>
          Use your separately issued contributor account. Administrator
          credentials are not contributor credentials. No public
          self-registration is available.
        </p>
        <form action="/api/contributor/session" method="post">
          <label>
            Contributor username
            <input
              name="username"
              required
              maxLength={100}
              autoComplete="username"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              maxLength={256}
              autoComplete="current-password"
            />
          </label>
          <button>Sign in</button>
        </form>
      </div>
    );
  const rows = await ownSubmissions(
    (await cookies()).get("contributor")?.value || "",
  );
  return (
    <div className="page prose">
      <p className="eyebrow">Private contributor workspace</p>
      <h1>Your contributions</h1>
      {user.is_demo && (
        <p className="notice">
          SYNTHETIC ACCOUNT — disposable local workflow. These names and
          documents do not represent real contributors or submissions.
        </p>
      )}
      <p>Signed in as {user.display_name}.</p>
      <ContributorControls />
      {contributorSubmissionsEnabled() ? (
        <p>
          <Link className="button" href="/contribute/workspace/new">
            Start a text draft →
          </Link>
        </p>
      ) : (
        <p>Submission collection is closed.</p>
      )}
      <h2>Drafts and review outcomes</h2>
      {rows.length ? (
        <ul>
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={"/contribute/workspace/" + r.id}>
                {r.document.title || "Untitled draft"}
              </Link>{" "}
              · {r.state.replaceAll("_", " ")} · version {r.version}
            </li>
          ))}
        </ul>
      ) : (
        <p>No drafts yet.</p>
      )}
      <details>
        <summary>Your attribution profile</summary>
        <p>
          Profile changes are private until an editor approves a submission with
          a snapshot of those details. Affiliations remain author-provided,
          without a verification claim.
        </p>
        <ProfileForm
          profile={{
            display_name: user.display_name,
            bio: user.bio,
            affiliation: user.affiliation,
            links: user.links,
          }}
        />
      </details>
      <p>
        <Link href="/contribute">Draft program terms and expectations</Link>
      </p>
    </div>
  );
}
