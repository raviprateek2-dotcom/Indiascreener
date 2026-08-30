import Link from "next/link";

/**
 * Founder section for the About page — Ravi Prateek's journey + contact.
 *
 * Social links live in ONE place (FOUNDER_SOCIALS below). Four of the five
 * hrefs are placeholders ("#") until the real profile URLs are supplied —
 * replace the `href` values in place; nothing else needs to change. The
 * email link is live. Icons are inline single-colour brand marks (24×24,
 * currentColor) so this stays a server component with no client JS.
 */

type Social = {
  name: string;
  href: string;
  // A real destination yet? Placeholders render as non-interactive so the
  // page never ships a dead link that looks live.
  ready: boolean;
  path: string;
  viewBox?: string;
};

const FOUNDER_SOCIALS: Social[] = [
  {
    name: "LinkedIn",
    href: "#", // TODO: https://www.linkedin.com/in/<handle>
    ready: false,
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z",
  },
  {
    name: "X",
    href: "#", // TODO: https://x.com/<handle>
    ready: false,
    path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  },
  {
    name: "GitHub",
    href: "#", // TODO: https://github.com/<handle>
    ready: false,
    path: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
  },
  {
    name: "Instagram",
    href: "#", // TODO: https://www.instagram.com/<handle>
    ready: false,
    path: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z",
  },
  {
    name: "Email",
    href: "mailto:ravi.prateek2@gmail.com",
    ready: true,
    path: "M1.5 8.67v8.58a3 3 0 003 3h15a3 3 0 003-3V8.67l-8.928 5.493a3 3 0 01-3.144 0L1.5 8.67zM22.5 6.908V6.75a3 3 0 00-3-3h-15a3 3 0 00-3 3v.158l9.714 5.978a1.5 1.5 0 001.572 0L22.5 6.908z",
  },
];

const CREDENTIALS = [
  { field: "Manufacturing Engineering", school: "NSIT, Delhi" },
  { field: "Generative AI", school: "IIT Roorkee" },
  { field: "MBA", school: "Univ. of Western Australia" },
];

function SocialIcon({ social }: { social: Social }) {
  const shared =
    "flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text-secondary transition-colors";
  const icon = (
    <svg
      viewBox={social.viewBox ?? "0 0 24 24"}
      className="h-[18px] w-[18px]"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={social.path} />
    </svg>
  );

  if (!social.ready) {
    // Placeholder until a real URL is supplied — non-interactive, so no
    // dead link ships. aria-disabled keeps it out of the tab order's promises.
    return (
      <span
        className={`${shared} opacity-40`}
        aria-label={`${social.name} (link coming soon)`}
        title={`${social.name} — link coming soon`}
      >
        {icon}
      </span>
    );
  }

  const external = social.href.startsWith("http");
  return (
    <Link
      href={social.href}
      aria-label={social.name}
      className={`${shared} hover:border-accent hover:text-accent`}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {icon}
    </Link>
  );
}

export function FounderNote() {
  return (
    <section aria-labelledby="founder-heading" className="flex flex-col gap-6">
      <h2 id="founder-heading" className="font-display text-section-heading text-text-primary">
        The Person Behind the Terminal
      </h2>

      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <p className="font-display text-card-heading text-text-primary">Ravi Prateek</p>
          <p className="text-label uppercase tracking-wider text-accent">
            Founder &amp; Sole Engineer · Tier-one education
          </p>
        </div>

        {/* Education pills */}
        <div className="flex flex-wrap gap-2">
          {CREDENTIALS.map((c) => (
            <span
              key={c.school}
              className="inline-flex flex-col rounded-lg border border-border bg-base px-3 py-2 text-xs"
            >
              <span className="font-semibold text-text-primary">{c.field}</span>
              <span className="text-text-secondary">{c.school}</span>
            </span>
          ))}
        </div>

        {/* Journey */}
        <div className="flex flex-col gap-4 text-body text-text-secondary leading-relaxed">
          <p>
            This platform wasn&apos;t built by a funded team with a runway to burn. It was built by
            one person who had failed enough times to stop being afraid of it. My path was never a
            straight line — a Manufacturing Engineer trained at NSIT, a student of Generative AI at
            IIT Roorkee, an MBA from the University of Western Australia. Three disciplines, three
            different ways of seeing a problem, and more dead-ends between them than I can neatly
            count. Ventures that didn&apos;t work. Bets that were too early, or simply wrong. Every
            one of them took something — and every one of them left a tool behind.
          </p>
          <p>
            What survived each setback wasn&apos;t luck; it was a way of working.{" "}
            <strong className="text-text-primary">Discipline over motivation</strong> — showing up
            on the days it would have been easier not to.{" "}
            <strong className="text-text-primary">Evidence over opinion</strong> — no claim ships
            without a number behind it.{" "}
            <strong className="text-text-primary">Excellence as the floor, not the ceiling</strong>{" "}
            — refusing to release anything I wouldn&apos;t stake my own capital on. TheScreener is
            the compound interest of those lessons: an instrument I first wanted for myself, built
            to the standard I wish someone had held me to years earlier.
          </p>
          <p>
            Finance analytics is where the engineer, the AI researcher, and the operator in me
            finally agree. Markets are ruthless with noise and generous with rigor — which makes
            them exactly the arena this work was made for. If this terminal saves you from one
            bad decision, or reveals one company the crowd overlooked, then every failure that
            taught me how to build it was worth the tuition.
          </p>
        </div>

        {/* Values */}
        <div className="grid grid-cols-3 gap-3">
          {["Dedication", "Discipline", "Excellence"].map((v) => (
            <div
              key={v}
              className="rounded-lg border border-border bg-base px-3 py-3 text-center text-sm font-semibold text-text-primary"
            >
              {v}
            </div>
          ))}
        </div>

        {/* Socials */}
        <div className="flex flex-col gap-3 border-t border-border pt-6">
          <p className="text-label uppercase tracking-wider text-text-secondary">Connect</p>
          <div className="flex flex-wrap gap-3">
            {FOUNDER_SOCIALS.map((s) => (
              <SocialIcon key={s.name} social={s} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
