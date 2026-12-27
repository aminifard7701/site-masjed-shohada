/* eslint-disable @next/next/no-img-element */
export function DefaultLogoSvg({ className = "h-full w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 280" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="لوگوی مسجد شهداء بندر ماهشهر">
      <path d="M26 258V132C26 84 66 60 100 40c34 20 74 44 74 92v126z" strokeWidth="7" />
      <path d="M100 8c3 9 11 10 11 19 0 5-4 8-8 7 3 3 1 7-3 7s-6-4-3-7c-4 1-8-2-8-7 0-9 8-10 11-19z" fill="currentColor" stroke="none" />
      <text x="100" y="98" textAnchor="middle" fontSize="19" fontWeight="700" fill="currentColor" stroke="none" fontFamily="Vazirmatn, Tahoma, sans-serif">ماهشهر</text>
      <text x="100" y="124" textAnchor="middle" fontSize="19" fontWeight="700" fill="currentColor" stroke="none" fontFamily="Vazirmatn, Tahoma, sans-serif">بندر</text>
      <text x="100" y="200" textAnchor="middle" fontSize="52" fontWeight="900" fill="currentColor" stroke="none" fontFamily="Vazirmatn, Tahoma, sans-serif">شهداء</text>
    </svg>
  );
}

/** Site logo: uploaded logo (auto-sized, aspect ratio preserved) or the built-in vector logo. */
export function Logo({ logoId, className = "h-12" }: { logoId?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-xl bg-black p-1.5 text-white shadow-lg ring-1 ring-gold/40 ${className}`}>
      {logoId ? (
        <img src={`/media/${logoId}/display`} alt="لوگو" className="h-full w-auto max-w-[90px] object-contain" />
      ) : (
        <DefaultLogoSvg />
      )}
    </span>
  );
}
