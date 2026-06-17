import { Reveal, SectionHeader } from "@/components/reveal";

export function About() {
  return (
    <section id="about" className="mx-auto max-w-site scroll-mt-20 px-5 py-24">
      <SectionHeader index="04" label="about" title="The short version" />
      <Reveal>
        <div className="max-w-2xl space-y-5 text-base leading-relaxed text-muted">
          <p>
            I&apos;m a Computer Science student at the University of South Florida, and
            the pattern in everything I work on is the same: find a process that&apos;s
            slow, manual, or invisible — and build the tool that fixes it.
          </p>
          <p>
            That&apos;s taken a few forms. A fitness and nutrition PWA I use every day.
            Internal software at a trading company — logistics tracking for the trucking
            department, a ticket system for traders and ops, a parser that takes manual
            work off the credit team&apos;s plate. And research at USF&apos;s RARE Lab,
            where I work on robot manipulation: building datasets from robot episodes,
            action classification, and wiring voice feedback into task flows.
          </p>
          <p>
            The common thread is that I like shipping things people actually use. School
            teaches the theory; the projects are where it gets real.
          </p>
        </div>
      </Reveal>
    </section>
  );
}
