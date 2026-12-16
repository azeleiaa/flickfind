export default function Logo({ className = "w-8 h-8" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <polygon
        points="18,2 33,10 33,26 18,34 3,26 3,10"
        fill="#C8102E"
        stroke="#111111"
        strokeWidth="2"
      />
      <polygon points="15,12 25,18 15,24" fill="#FFFFFF" />
    </svg>
  );
}
