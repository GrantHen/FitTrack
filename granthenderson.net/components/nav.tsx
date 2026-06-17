"use client";

import { motion, useScroll, useSpring } from "framer-motion";
import { CommandPalette } from "@/components/command-palette";
import { ThemeToggle } from "@/components/theme-toggle";
import { links } from "@/lib/data";

const navItems = [
  { label: "projects", href: "#projects" },
  { label: "experience", href: "#experience" },
  { label: "skills", href: "#skills" },
  { label: "about", href: "#about" },
  { label: "contact", href: "#contact" },
];

export function Nav() {
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-edge/70 bg-bg/80 backdrop-blur-md">
      {/* Scroll progress — doubles as a subtle "loading bar" accent */}
      <motion.div
        className="absolute bottom-0 left-0 h-px w-full origin-left bg-accent"
        style={{ scaleX: progress }}
        aria-hidden
      />
      <nav className="mx-auto flex h-14 max-w-site items-center justify-between px-5">
        <a href="#top" className="font-mono text-sm font-medium tracking-tight">
          <span className="text-accent">~/</span>grant-henderson
        </a>
        <div className="flex items-center gap-1 sm:gap-2">
          <ul className="hidden items-center md:flex">
            {navItems.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="rounded-md px-3 py-1.5 font-mono text-xs text-muted transition-colors hover:text-accent"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <CommandPalette />
          <a
            href={links.resume}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-edge px-2.5 py-1.5 font-mono text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            resume
          </a>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
