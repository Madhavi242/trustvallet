export function ShieldIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#60A5FA" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z" />
      <rect x="9" y="10" width="6" height="5" rx="1" />
      <path d="M10 10V8.5a2 2 0 0 1 4 0V10" />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <div className="flex items-center gap-3">
      <ShieldIcon size={size} />
      <span className="font-display text-xl font-bold text-slate-50">TrustVault</span>
    </div>
  );
}
