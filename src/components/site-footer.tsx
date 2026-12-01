import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[#e2d5e2]">
      <div className="container-page grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="text-lg font-bold tracking-tight">Novara<span className="text-[#c96f4a]">.</span></p>
          <p className="mt-2 max-w-sm text-sm text-[#645a6d]">A daydream of planets — and a quieter place to build real things with other students.</p>
          <p className="mt-4 text-xs text-[#645a6d]">Pilot for adults 18+. Demo data only until production review is signed off.</p>
        </div>
        <div>
          <p className="eyebrow mb-2">The network</p>
          <ul className="grid gap-1.5 text-sm text-[#645a6d]">
            <li><Link className="hover:text-[#2e2535]" href="/discover">Discover studios</Link></li>
            <li><Link className="hover:text-[#2e2535]" href="/portfolio">Student portfolios</Link></li>
            <li><Link className="hover:text-[#2e2535]" href="/dashboard">Today</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-2">Trust</p>
          <ul className="grid gap-1.5 text-sm text-[#645a6d]">
            <li><Link className="hover:text-[#2e2535]" href="/privacy">Privacy &amp; safety</Link></li>
            <li><Link className="hover:text-[#2e2535]" href="/support">Get human support</Link></li>
            <li><Link className="hover:text-[#2e2535]" href="/transparency">How scoring works</Link></li>
          </ul>
        </div>
      </div>
      <div className="container-page flex flex-wrap items-center justify-between gap-2 border-t border-[#e2d5e2] py-4 text-xs text-[#645a6d]">
        <span>© {new Date().getFullYear()} Novara. Built with care.</span>
        <span>No score can remove you. Ever.</span>
      </div>
    </footer>
  );
}