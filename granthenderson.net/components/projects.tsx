"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { projects, statusLabels, type Project } from "@/lib/data";
import { Reveal, SectionHeader } from "@/components/reveal";

function StatusBadge({ status }: { status: Project["status"] }) {
  const live = status === "live";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-edge px-2.5 py-1 font-mono text-[10px] tracking-wider text-muted">
      <span
        className={`h-1.5 w-1.5 rounded-full ${live ? "animate-pulse bg-accent" : "bg-faint"}`}
        aria-hidden
      />
      {statusLabels[status]}
    </span>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);

  return (
    <motion.article
      layout
      className="group rounded-xl border border-edge bg-surface transition-colors hover:border-accent/50"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full p-6 text-left"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-xs text-faint">{project.index}</span>
            <h3 className="font-display text-xl font-semibold tracking-tight">
              {project.name}
            </h3>
          </div>
          <StatusBadge status={project.status} />
        </div>
        <p className="mt-2 text-sm text-muted">{project.tagline}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {project.stack.map((tech) => (
            <span
              key={tech}
              className="rounded bg-accent-soft px-2 py-0.5 font-mono text-[11px] text-ink/80 dark:text-ink"
            >
              {tech}
            </span>
          ))}
        </div>
        <span className="mt-4 inline-block font-mono text-[11px] text-faint transition-colors group-hover:text-accent">
          {open ? "− collapse" : "+ case study"}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t border-edge px-6 py-5 text-sm leading-relaxed">
              <div>
                <p className="section-label mb-1.5">problem</p>
                <p className="text-muted">{project.problem}</p>
              </div>
              <div>
                <p className="section-label mb-1.5">what I built</p>
                <p className="text-muted">{project.built}</p>
              </div>
              <div>
                <p className="section-label mb-1.5">highlights</p>
                <ul className="space-y-1.5">
                  {project.details.map((d) => (
                    <li key={d} className="flex gap-2 text-muted">
                      <span className="mt-[3px] shrink-0 font-mono text-accent">▸</span>
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="section-label mb-1.5">role</p>
                <p className="text-muted">{project.role}</p>
              </div>
              {project.link && (
                <a
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-mono text-xs text-accent underline-offset-4 hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  visit project ↗
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export function Projects() {
  return (
    <section id="projects" className="mx-auto max-w-site scroll-mt-20 px-5 py-24">
      <SectionHeader index="01" label="projects" title="Things I've shipped" />
      <div className="grid gap-5 md:grid-cols-2">
        {projects.map((p, i) => (
          <Reveal key={p.slug} delay={(i % 2) * 0.1}>
            <ProjectCard project={p} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
