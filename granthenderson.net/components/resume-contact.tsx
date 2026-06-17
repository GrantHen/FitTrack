import { links, targetRoles } from "@/lib/data";
import { Reveal, SectionHeader } from "@/components/reveal";

export function ResumeContact() {
  return (
    <section id="contact" className="mx-auto max-w-site scroll-mt-20 px-5 pb-32 pt-24">
      <SectionHeader index="05" label="contact" title="Looking for someone who ships?" />
      <div className="grid gap-10 lg:grid-cols-2">
        <Reveal>
          <div>
            <p className="max-w-md text-base leading-relaxed text-muted">
              I&apos;m currently targeting internships where I can build real things:
            </p>
            <ul className="mt-4 space-y-2">
              {targetRoles.map((role) => (
                <li key={role} className="flex items-center gap-2.5 text-sm">
                  <span className="font-mono text-accent">▸</span>
                  {role}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={links.resume}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-bg transition-transform hover:-translate-y-0.5"
              >
                View resume
              </a>
              <a
                href={links.resume}
                download="Grant-Henderson-Resume.pdf"
                className="rounded-md border border-edge px-5 py-2.5 text-sm font-medium transition-colors hover:border-accent hover:text-accent"
              >
                Download PDF
              </a>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="rounded-xl border border-edge bg-surface p-6">
            <p className="font-mono text-[11px] text-faint">$ contact --grant</p>
            <ul className="mt-4 space-y-3.5">
              <li>
                <a
                  href={`mailto:${links.email}`}
                  className="group flex items-center justify-between gap-4 text-sm"
                >
                  <span className="font-mono text-xs text-faint">email</span>
                  <span className="text-muted underline-offset-4 transition-colors group-hover:text-accent group-hover:underline">
                    {links.email}
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={links.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-4 text-sm"
                >
                  <span className="font-mono text-xs text-faint">linkedin</span>
                  <span className="text-muted underline-offset-4 transition-colors group-hover:text-accent group-hover:underline">
                    /in/granthendo ↗
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={links.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-4 text-sm"
                >
                  <span className="font-mono text-xs text-faint">github</span>
                  <span className="text-muted underline-offset-4 transition-colors group-hover:text-accent group-hover:underline">
                    /GrantHen ↗
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={links.fitTracker}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-4 text-sm"
                >
                  <span className="font-mono text-xs text-faint">live app</span>
                  <span className="text-muted underline-offset-4 transition-colors group-hover:text-accent group-hover:underline">
                    fit.granthenderson.net ↗
                  </span>
                </a>
              </li>
            </ul>
            <p className="mt-6 border-t border-edge pt-4 font-mono text-[11px] leading-relaxed text-faint">
              Fastest response: email. Usually within a day.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
