const BADGES = {
  owner: "bg-slate-100 text-slate-700",
  admin: "bg-amber-50 text-amber-800",
  download: "bg-emerald-50 text-emerald-700",
  view: "bg-orange-50 text-orange-800",
  private: "bg-gray-100 text-gray-700",
  shared: "bg-blue-50 text-blue-700",
} as const;

const LABELS = {
  owner: "Owner",
  admin: "Admin",
  download: "Can download",
  view: "View only",
  private: "Private",
  shared: "Shared",
};

export function Badge({ kind, children }: { kind: keyof typeof BADGES; children?: React.ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold ${BADGES[kind]}`}>
      {children ?? LABELS[kind]}
    </span>
  );
}

export function Card({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between gap-4 border-b border-gray-200 px-6 py-4">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        {aside && <div className="text-[13px] text-gray-600">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function formatDate(value: Date | string): string {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata",
  });
}
