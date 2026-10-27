"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function ContributorControls() {
  const [error, setError] = useState("");
  const router = useRouter();
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          try {
            const r = await fetch("/api/contributor/session", {
              method: "DELETE",
            });
            if (!r.ok) throw Error();
            router.refresh();
          } catch {
            setError("Sign-out did not complete. Please retry.");
          }
        }}
      >
        Sign out of contributor account
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
