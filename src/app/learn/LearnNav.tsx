"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const destinations = [
  ["Start Here", "/learn"],
  ["Learning Paths", "/learn/paths"],
  ["Glossary", "/learn/glossary"],
  ["Building with AI", "/learn/sections/engineering"],
  ["Operating and Evaluating AI", "/learn/sections/operations"],
  ["Tooling and Evidence", "/learn/evaluate"],
];
export default function LearnNav({
  guideAreas,
}: {
  guideAreas: Record<string, string>;
}) {
  const path = usePathname();
  const guide = path.split("/")[3];
  const area = path.startsWith("/learn/guides/")
    ? guideAreas[guide]
    : undefined;
  const active = path.startsWith("/learn/paths")
    ? "/learn/paths"
    : area === "foundations"
      ? "/learn"
      : area === "engineering"
        ? "/learn/sections/engineering"
        : area === "operations"
          ? "/learn/sections/operations"
          : area === "evidence"
            ? "/learn/evaluate"
            : path.startsWith("/learn/glossary")
              ? "/learn/glossary"
              : path.startsWith("/learn/sections/foundations")
                ? "/learn"
                : path.startsWith("/learn/taxonomy")
                  ? "/learn/evaluate"
                  : path;
  return (
    <nav className="learn-nav" aria-label="Learning sections">
      {destinations.map(([label, href]) => (
        <Link
          key={href}
          href={href}
          aria-current={active === href ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
