import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Structure — Permit Compliance Copilot" };

function GridIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-white">
      <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-900 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 shadow-lg shadow-orange-500/30 transition-transform group-hover:scale-105">
                <GridIcon />
              </div>
              <div className="leading-none">
                <div className="text-sm font-bold tracking-tight text-white">Structure</div>
                <div className="text-xs text-slate-400">permit compliance</div>
              </div>
            </Link>
            <nav className="flex gap-1">
              <Link href="/" className="rounded-lg px-3 py-1.5 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white">
                Review
              </Link>
              <Link href="/runs" className="rounded-lg px-3 py-1.5 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white">
                Traces
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>

        <footer className="mt-16 border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-5xl px-6 py-5 text-xs text-slate-400">
            Preliminary review aid only. Findings cite paraphrased provisions from a limited curated corpus (2022 CBC/CRC);
            verify against the code edition adopted by your local jurisdiction.
          </div>
        </footer>
      </body>
    </html>
  );
}
