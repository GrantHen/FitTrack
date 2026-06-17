"use client";

import { motion, useScroll, useSpring } from "framer-motion";
import { useRef } from "react";
import { timeline } from "@/lib/data";
import { Reveal, SectionHeader } from "@/components/reveal";

export function Timeline() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 80%", "end 60%"],
  });
  const line = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <section id="experience" className="mx-auto max-w-site scroll-mt-20 px-5 py-24">
      <SectionHeader index="02" label="experience" title="Student → builder → researcher" />
      <ol ref={ref} className="relative ml-3 space-y-12 border-l border-edge pl-8">
        {/* Animated line that draws itself as you scroll */}
        <motion.span
          className="absolute -left-px top-0 w-px origin-top bg-accent"
          style={{ scaleY: line, height: "100%" }}
          aria-hidden
        />
        {timeline.map((entry) => (
          <Reveal key={entry.title}>
            <li className="relative">
              <span
                className="absolute -left-[37px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-accent bg-bg"
                aria-hidden
              />
              <p className="font-mono text-xs text-faint">{entry.period}</p>
              <h3 className="mt-1.5 font-display text-lg font-semibold tracking-tight">
                {entry.title}
              </h3>
              <p className="font-mono text-xs text-accent">{entry.org}</p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                {entry.summary}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-edge px-2 py-0.5 font-mono text-[10px] text-muted"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </li>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}
