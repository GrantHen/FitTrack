export function Footer() {
  return (
    <footer className="border-t border-edge">
      <div className="mx-auto flex max-w-site flex-col items-center justify-between gap-2 px-5 py-8 font-mono text-[11px] text-faint sm:flex-row">
        <p>© {new Date().getFullYear()} Grant Henderson</p>
        <p>
          designed &amp; built by hand · <span className="text-accent">⌘K</span> to navigate
        </p>
      </div>
    </footer>
  );
}
