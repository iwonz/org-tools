export function WorkspaceMark({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 40 40">
      <rect width="40" height="40" rx="12" fill="#222038" />
      <path
        d="M20 13v6m-9 7v-4a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v4"
        stroke="white"
        strokeWidth="2.5"
      />
      <rect x="14" y="6" width="12" height="10" rx="4" fill="#b3a0ff" />
      <circle cx="11" cy="28" r="5" fill="#ffb796" />
      <rect x="24" y="23" width="10" height="10" rx="3" fill="#80e4cc" />
    </svg>
  );
}
