import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Structure - Permit Compliance Copilot" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-stone-300 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              Structure <span className="font-normal text-stone-500">/ permit compliance copilot</span>
            </Link>
            <nav className="flex gap-5 text-sm text-stone-600">
              <Link href="/">Review a document</Link>
              <Link href="/runs">Run traces</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
        <footer className="mx-auto max-w-5xl px-6 pb-10 text-xs text-stone-500">
          Preliminary review aid only. Findings cite paraphrased provisions from a limited curated corpus (2022 CBC/CRC); verify against the code edition adopted by your jurisdiction.
        </footer>
      </body>
    </html>
  );
}
