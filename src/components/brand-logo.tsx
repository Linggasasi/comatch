export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="#1D1D1F" />
      <circle cx="11" cy="14" r="4.5" stroke="#FFFFFF" strokeWidth="2.2" />
      <circle cx="17" cy="14" r="4.5" stroke="#FFFFFF" strokeWidth="2.2" strokeOpacity="0.45" />
    </svg>
  );
}
