import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl flex-col justify-center px-6 py-20">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6f5a86]">404 · Off orbit</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#2e2535]">This page is not here.</h1>
      <p className="mt-4 max-w-lg text-sm leading-7 text-[#564b60]">
        The link may be old, or the page may be private. Private work stays private unless you are a member or have a live case.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/discover" className="inline-flex h-11 items-center justify-center rounded-full bg-[#2e2535] px-6 text-sm font-semibold text-[#fff8f1] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7c5c9e]">
          Discover studios
        </Link>
        <Link href="/" className="inline-flex h-11 items-center justify-center rounded-full border border-[#cbbccb] bg-[#fffaf5] px-6 text-sm font-semibold text-[#2e2535] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7c5c9e]">
          Back home
        </Link>
      </div>
    </main>
  );
}
