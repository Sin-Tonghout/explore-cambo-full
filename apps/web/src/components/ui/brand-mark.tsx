export function BrandMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Simple geometric temple silhouette and horizon line */}
      <path d="M12 4L9.5 9H14.5L12 4Z" />
      <path d="M6.5 11L4.8 14.5H8.2L6.5 11Z" />
      <path d="M17.5 11L15.8 14.5H19.2L17.5 11Z" />
      <path d="M8.5 14.5V9H15.5V14.5" />
      <path d="M3 18H21" />
      <path d="M5 14.5H19" />
    </svg>
  );
}
