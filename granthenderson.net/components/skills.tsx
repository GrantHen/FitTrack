"use client";

import { skillGroups } from "@/lib/data";
import { Reveal, SectionHeader } from "@/components/reveal";

export function Skills() {
  return (
    <section id="skills" className="mx-auto max-w-site scroll-mt-20 px-5 py-24">
      <SectionHeader index="03" label="skills" title="Tools I actually use" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {skillGroups.map((group, i) => (
          <Reveal key={group.label} delay={(i % 3) * 0.08}>
            <div className="h-full rounded-xl border border-edge bg-surface p-5 transition-colors hover:border-accent/50">
              <p className="font-mono text-[11px] text-faint">{group.command}</p>
              <h3 className="mt-1 font-display text-base font-semibold">{group.label}</h3>
              <ul className="mt-3 space-y-1.5">
                {group.skills.map((skill) => (
                  <li key={skill} className="flex items-center gap-2 text-sm text-muted">
                    <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
