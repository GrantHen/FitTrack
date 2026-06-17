"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { links } from "@/lib/data";

interface Command {
  group: string;
  label: string;
  hint?: string;
  action: () => void;
}

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: Command[] = [
    { group: "Navigate", label: "Projects", hint: "01", action: () => scrollTo("projects") },
    { group: "Navigate", label: "Experience", hint: "02", action: () => scrollTo("experience") },
    { group: "Navigate", label: "Skills", hint: "03", action: () => scrollTo("skills") },
    { group: "Navigate", label: "About", hint: "04", action: () => scrollTo("about") },
    { group: "Navigate", label: "Contact", hint: "05", action: () => scrollTo("contact") },
    { group: "Open", label: "FitTracker", hint: "fit.granthenderson.net", action: () => window.open(links.fitTracker, "_blank") },
    { group: "Open", label: "GitHub", hint: "GrantHen", action: () => window.open(links.github, "_blank") },
    { group: "Open", label: "LinkedIn", hint: "granthendo", action: () => window.open(links.linkedin, "_blank") },
    { group: "Open", label: "Resume (PDF)", hint: "view", action: () => window.open(links.resume, "_blank") },
    { group: "Contact", label: "Email Grant", hint: links.email, action: () => (window.location.href = `mailto:${links.email}`) },
  ];

  const filtered = commands.filter((c) =>
    `${c.group} ${c.label}`.toLowerCase().includes(query.toLowerCase())
  );

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && filtered[active]) {
      filtered[active].action();
      close();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden items-center gap-2 rounded-md border border-edge px-2.5 py-1.5 font-mono text-xs text-muted transition-colors hover:border-accent hover:text-accent sm:flex"
        aria-label="Open command palette"
      >
        <span>search</span>
        <kbd className="rounded bg-edge/60 px-1.5 py-0.5 text-[10px]">⌘K</kbd>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[15vh] backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
          >
            <motion.div
              className="w-full max-w-lg overflow-hidden rounded-xl border border-edge bg-surface shadow-2xl"
              initial={{ scale: 0.96, y: -8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: -8, opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 border-b border-edge px-4">
                <span className="font-mono text-sm text-accent">❯</span>
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onInputKey}
                  placeholder="Type a command…"
                  className="w-full bg-transparent py-3.5 font-mono text-sm outline-none placeholder:text-faint"
                />
              </div>
              <ul className="max-h-72 overflow-y-auto p-2">
                {filtered.length === 0 && (
                  <li className="px-3 py-6 text-center font-mono text-xs text-faint">
                    no matches — try &quot;projects&quot;
                  </li>
                )}
                {filtered.map((c, i) => (
                  <li key={`${c.group}-${c.label}`}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => {
                        c.action();
                        close();
                      }}
                      className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm transition-colors ${
                        i === active ? "bg-accent-soft text-ink" : "text-muted"
                      }`}
                    >
                      <span>
                        <span className="mr-2 font-mono text-[10px] uppercase tracking-wider text-faint">
                          {c.group}
                        </span>
                        {c.label}
                      </span>
                      {c.hint && <span className="font-mono text-[10px] text-faint">{c.hint}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
