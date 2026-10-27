"use client";
import { useState } from "react";
export default function ProfileForm({
  profile,
}: {
  profile: {
    display_name: string;
    bio: string;
    affiliation: string;
    links: string[];
  };
}) {
  const [message, setMessage] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          const r = await fetch("/api/contributor/documents", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "profile",
              document: {
                display_name: String(f.get("display_name") || ""),
                bio: String(f.get("bio") || ""),
                affiliation: String(f.get("affiliation") || ""),
                links: String(f.get("links") || "")
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean),
              },
            }),
          });
          const data = await r.json();
          setMessage(r.ok ? "Profile saved privately." : data.error);
        } catch {
          setMessage("Could not save. Your form values are retained.");
        }
      }}
    >
      <label>
        Display name
        <input
          name="display_name"
          defaultValue={profile.display_name}
          maxLength={100}
          required
        />
      </label>
      <label>
        Short biography
        <textarea name="bio" defaultValue={profile.bio} maxLength={800} />
      </label>
      <label>
        Optional affiliation (self-reported)
        <input
          name="affiliation"
          defaultValue={profile.affiliation}
          maxLength={150}
        />
      </label>
      <label>
        Optional public HTTPS links (one per line, maximum three)
        <textarea name="links" defaultValue={profile.links.join("\n")} />
      </label>
      <button>Save private profile</button>
      <p role="status">{message}</p>
    </form>
  );
}
