import { cn } from "@/lib/cn";

/** One drawn icon per print division (stroke style, inherits currentColor). */
export function DivisionIcon({ slug, className }: { slug: string; className?: string }) {
  const common = {
    viewBox: "0 0 40 40",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: cn("size-10", className),
  };

  switch (slug) {
    case "labels-stickers":
      return (
        <svg {...common}>
          <path d="M10 6h20a4 4 0 0 1 4 4v14L24 34H10a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z" />
          <path d="M34 24h-6a4 4 0 0 0-4 4v6" />
          <path d="M13 15h12M13 21h7" />
        </svg>
      );
    case "race-event-numbers":
      return (
        <svg {...common}>
          <rect x="6" y="9" width="28" height="22" rx="3" />
          <circle cx="10.5" cy="13.5" r="1" />
          <circle cx="29.5" cy="13.5" r="1" />
          <path d="M14 25v-9l-2.5 2M19.5 17.5a2.5 2.5 0 1 1 4.5 1.5L19.5 25H25" />
        </svg>
      );
    case "mtb-boards":
      return (
        <svg {...common}>
          <path d="M8 10c4-3 20-3 24 0l-2 18c-3 3-17 3-20 0Z" />
          <path d="M20 14v12M17 16.5l3-2.5" />
        </svg>
      );
    case "stamps":
      return (
        <svg {...common}>
          <path d="M16 6h8v9l4 4H12l4-4Z" />
          <rect x="9" y="19" width="22" height="7" rx="1.5" />
          <path d="M9 32h22" />
        </svg>
      );
    case "trophies":
      return (
        <svg {...common}>
          <path d="M13 6h14v8a7 7 0 0 1-14 0Z" />
          <path d="M13 9H8a4 4 0 0 0 5 6M27 9h5a4 4 0 0 1-5 6M20 21v5M14 34h12l-2-8h-8Z" />
        </svg>
      );
    case "laser-cut":
      return (
        <svg {...common}>
          <path d="M6 30h28M10 30l6-14 5 8 4-6 5 12" strokeDasharray="0" />
          <path d="M28 6l-4 6" />
          <path d="M27 4l3 3" />
          <circle cx="23" cy="13" r="0.6" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="8" y="8" width="24" height="24" rx="4" />
        </svg>
      );
  }
}
