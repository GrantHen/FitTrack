"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { heroRoles, links } from "@/lib/data";

/** Typewriter that cycles through what Grant builds. */
function RoleTyper() {
  const reduce = useReducedMotion();
  const [roleIdx, setRoleIdx] = useState(0);
  const [text, setText] = useState(reduce ? heroRoles[0] : "");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reduce) return;
    const full = heroRoles[roleIdx];
    const timeout = setTimeout(
      () => {
        if (!deleting) {
          const next = full.slice(0, text.length + 1);
          setText(next);
          if (next === full) setTimeout(() => setDeleting(true), 1800);
        } else {
          const next = full.slice(0, text.length - 1);
          setText(next);
          if (next === "") {
            setDeleting(false);
            setRoleIdx((i) => (i + 1) % heroRoles.length);
          }
        }
      },
      deleting ? 32 : 58
    );
    return () => clearTimeout(timeout);
  }, [text, deleting, roleIdx, reduce]);

  return (
    <span className="text-accent">
      {text}
      <span className="caret" aria-hidden>
        ▌
      </span>
    </span>
  );
}

/** Fake-but-honest build log: every line is a real thing on this site. */
const buildLog = [
  { t: "09:41:02", msg: "deploy fit.granthenderson.net … ok", tone: "ok" },
  { t: "11:17:45", msg: "lerobot: dataset episodes labeled", tone: "info" },
  { t: "13:02:11", msg: "power-automate: ticket flow synced", tone: "info" },
  { t: "15:48:09", msg: "milltracker: schema migration ✓", tone: "ok" },
  { t: "now", msg: "open to internships — summer 2026", tone: "accent" },
];

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pt-14">
      <div className="hero-grid absolute inset-0" aria-hidden />
      <div className="relative mx-auto grid max-w-site gap-12 px-5 pb-24 pt-20 sm:pt-28 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:gap-8">
        <div>
          <motion.p
            className="section-label"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            tampa, fl · cs @ university of south florida
          </motion.p>

          <motion.h1
            className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.21, 0.47, 0.32, 0.98] }}
          >
            Grant Henderson builds{" "}
            <span className="block min-h-[1.2em]">
              <RoleTyper />
            </span>
          </motion.h1>

          <motion.p
            className="mt-6 max-w-xl text-lg leading-relaxed text-muted"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
          >
            CS student working at the intersection of AI, robotics, automation, and
            real-world operations. Not just assignments — tools people actually use,
            from a live fitness PWA to robot learning pipelines and internal software
            running inside a trading company.
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap items-center gap-3"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
          >
            <a
              href="#projects"
              className="rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-bg transition-transform hover:-translate-y-0.5"
            >
              See the work
            </a>
            <a
              href={links.resume}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-edge px-5 py-2.5 text-sm font-medium transition-colors hover:border-accent hover:text-accent"
            >
              Resume
            </a>
            <span className="mx-1 hidden h-5 w-px bg-edge sm:block" aria-hidden />
            <a
              href={links.github}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs text-muted underline-offset-4 transition-colors hover:text-accent hover:underline"
            >
              github
            </a>
            <a
              href={links.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs text-muted underline-offset-4 transition-colors hover:text-accent hover:underline"
            >
              linkedin
            </a>
            <a
              href={links.fitTracker}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs text-muted underline-offset-4 transition-colors hover:text-accent hover:underline"
            >
              fit.granthenderson.net ↗
            </a>
          </motion.div>
        </div>

        {/* Build log terminal — the hero visual. Honest, technical, on-brand. */}
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.35, ease: [0.21, 0.47, 0.32, 0.98] }}
          className="rounded-xl border border-edge bg-surface/80 shadow-xl shadow-black/5 backdrop-blur"
        >
          <div className="flex items-center gap-1.5 border-b border-edge px-4 py-3">
            <span className="h-2.5 w-2.5 rounded-full bg-edge" />
            <span className="h-2.5 w-2.5 rounded-full bg-edge" />
            <span className="h-2.5 w-2.5 rounded-full bg-edge" />
            <span className="ml-3 font-mono text-[11px] text-faint">grant@usf — build.log</span>
          </div>
          <div className="space-y-2.5 p-4 font-mono text-[12px] leading-relaxed">
            {buildLog.map((line, i) => (
              <motion.div
                key={line.t}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 + i * 0.18 }}
                className="flex gap-3"
              >
                <span className="shrink-0 text-faint">{line.t}</span>
                <span
                  className={
                    line.tone === "accent"
                      ? "text-accent"
                      : line.tone === "ok"
                        ? "text-ink"
                        : "text-muted"
                  }
                >
                  {line.msg}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
