import { Logo } from "./Logo";

const POINTS = [
  "Checked on the server for every request",
  "View-only or download access per person",
  "Append-only audit trail you can verify",
];

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-wrap">
      <section className="flex flex-[1_1_520px] flex-col justify-between gap-12 bg-slate-900 p-10 text-slate-50 md:p-16">
        <Logo size={32} />
        <div className="flex max-w-md flex-col gap-5">
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            Share confidential files with exactly the right people.
          </h1>
          <p className="text-[17px] leading-relaxed text-slate-300">
            Every file is private until you share it. Revoke access and it stops working on the next click.
            Every view and download is on the record.
          </p>
        </div>
        <ul className="flex flex-col gap-3.5 text-[15px] text-slate-200">
          {POINTS.map((point) => (
            <li key={point} className="flex items-center gap-3">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#34D399" strokeWidth="2.2"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
              {point}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-[1_1_520px] items-center justify-center px-6 py-12">{children}</section>
    </div>
  );
}
