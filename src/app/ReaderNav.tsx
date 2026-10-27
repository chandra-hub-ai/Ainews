"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type KeyboardEvent } from "react";
const destinations = [
  ["Updates", "/releases"],
  ["Tools & Models", "/products"],
  ["Compare", "/compare"],
  ["Learn", "/learn"],
  ["Search", "/search"],
];
export default function ReaderNav({
  showLearn = false,
}: {
  showLearn?: boolean;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const current = (href: string) =>
    path === href || path.startsWith(href + "/");
  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      toggle.current?.focus();
    }
  }
  return (
    <>
      <div className="mobile-header-actions">
        <Link
          href="/search"
          aria-current={current("/search") ? "page" : undefined}
          onNavigate={() => setOpen(false)}
        >
          Search
        </Link>
        <button
          ref={toggle}
          type="button"
          className="nav-toggle"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="reader-nav-panel"
          onClick={() => setOpen(!open)}
          onKeyDown={closeOnEscape}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d={open ? "M4 4l8 8M12 4l-8 8" : "M2 4h12M2 8h12M2 12h12"}
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <div
        id="reader-nav-panel"
        className="reader-nav-panel"
        data-open={open}
        onKeyDown={closeOnEscape}
      >
        <nav className="site-nav" aria-label="Main navigation">
          {destinations.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={current(href) ? "page" : undefined}
              onNavigate={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <nav className="reader-utilities" aria-label="Find content">
          {[
            ["Research", "/research"],
            ["Saved decisions", "/decisions"],
            ["Pricing", "/pricing"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={current(href) ? "page" : undefined}
              onNavigate={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <noscript>
        <style>
          {
            "@media(max-width:680px){.reader-nav-panel{display:block!important}.nav-toggle{display:none!important}}"
          }
        </style>
      </noscript>
    </>
  );
}
