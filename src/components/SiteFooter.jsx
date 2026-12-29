import React from "react";

const SOCIAL_LINKS = [
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/wahyutrisnoaji/",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] fill-current" aria-hidden="true">
        <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M8.34 17V10.67H6.24V17H8.34M7.29 9.81A1.22 1.22 0 1 0 7.29 7.37A1.22 1.22 0 0 0 7.29 9.81M17.76 17V13.53C17.76 11.67 16.77 10.52 15.16 10.52C14.12 10.52 13.48 11.09 13.19 11.63H13.15V10.67H11.12C11.15 11.27 11.12 17 11.12 17H13.22V13.46C13.22 13.27 13.24 13.08 13.3 12.95C13.46 12.57 13.82 12.18 14.44 12.18C15.23 12.18 15.66 12.78 15.66 13.66V17H17.76Z" />
      </svg>
    )
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/_wahyu.tris/",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-[17px] w-[17px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    )
  },
  {
    name: "GitHub",
    href: "https://github.com/WahyuTrisnoAji",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.58 2 12.23C2 16.75 4.87 20.58 8.84 21.93C9.34 22.02 9.52 21.71 9.52 21.44C9.52 21.2 9.51 20.41 9.51 19.57C6.73 20.19 6.14 18.37 6.14 18.37C5.68 17.19 5.03 16.88 5.03 16.88C4.12 16.25 5.1 16.26 5.1 16.26C6.1 16.33 6.63 17.31 6.63 17.31C7.52 18.87 8.97 18.42 9.54 18.16C9.63 17.5 9.89 17.05 10.18 16.8C7.96 16.54 5.62 15.66 5.62 11.75C5.62 10.63 6.01 9.72 6.65 9.01C6.55 8.75 6.2 7.71 6.75 6.31C6.75 6.31 7.59 6.03 9.5 7.35C10.3 7.12 11.15 7.01 12 7.01C12.85 7.01 13.7 7.12 14.5 7.35C16.41 6.03 17.25 6.31 17.25 6.31C17.8 7.71 17.45 8.75 17.35 9.01C17.99 9.72 18.38 10.63 18.38 11.75C18.38 15.67 16.04 16.54 13.81 16.79C14.17 17.11 14.5 17.74 14.5 18.71C14.5 20.1 14.49 21.08 14.49 21.44C14.49 21.71 14.67 22.03 15.18 21.93C19.14 20.58 22 16.75 22 12.23C22 6.58 17.52 2 12 2Z" />
      </svg>
    )
  }
];

export default function SiteFooter({ version }) {
  return (
    <footer className="no-print border-t border-[var(--border)]/70 bg-[var(--bg-canvas)]">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 py-7 sm:flex-row sm:px-6">
        {/* Left: Elevated square social icon tiles */}
        <div className="flex items-center gap-3">
          {SOCIAL_LINKS.map((item) => (
            <a
              key={item.name}
              href={item.href}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={item.name}
              title={item.name}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)]/70 bg-[var(--bg-card)] text-[#8c95a6] shadow-[0_4px_12px_rgba(15,23,42,0.08)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--brand-border)] hover:text-[var(--brand)] hover:shadow-[0_6px_16px_rgba(22,82,240,0.14)] dark:text-[var(--ink-muted)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.35)]"
            >
              {item.icon}
            </a>
          ))}
        </div>

        {/* Right: Created by WahyuTrisnoAji. | © 2026. + subtle version */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13.5px] text-[var(--ink)]">
          <span>
            Created by{" "}
            <a
              href="https://github.com/WahyuTrisnoAji"
              target="_blank"
              rel="noreferrer noopener"
              className="font-medium text-[var(--brand)] hover:underline"
            >
              WahyuTrisnoAji.
            </a>
          </span>
          <span className="text-[var(--ink-faint)]">|</span>
          <span>&copy; 2026.</span>
          {version && (
            <span className="ml-1 rounded-md border border-[var(--border)] bg-[var(--bg-soft)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-faint)]">
              v{version}
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}
