// Hand-rolled 16px icon set — stroke icons, consistent 1.6 weight.

interface IconProps {
  size?: number;
  className?: string;
}

function base(props: IconProps) {
  return {
    width: props.size ?? 16,
    height: props.size ?? 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: props.className,
    "aria-hidden": true,
  };
}

export const IconPlus = (p: IconProps) => (
  <svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconX = (p: IconProps) => (
  <svg {...base(p)}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const IconDots = (p: IconProps) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" />
  </svg>
);
export const IconSearch = (p: IconProps) => (
  <svg {...base(p)}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
);
export const IconSun = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
export const IconMoon = (p: IconProps) => (
  <svg {...base(p)}><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" /></svg>
);
export const IconClock = (p: IconProps) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
export const IconCheck = (p: IconProps) => (
  <svg {...base(p)}><path d="m4.5 12.5 5 5 10-11" /></svg>
);
export const IconChecklist = (p: IconProps) => (
  <svg {...base(p)}><path d="m3.5 6 1.7 1.7L8.5 4.4M3.5 14l1.7 1.7 3.3-3.3M12 6h8.5M12 14h8.5M12 19h5" /></svg>
);
export const IconCalendar = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M8 3v4M16 3v4" />
  </svg>
);
export const IconColumns = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3" y="4" width="5.2" height="14" rx="1.5" /><rect x="9.4" y="4" width="5.2" height="10" rx="1.5" />
    <rect x="15.8" y="4" width="5.2" height="16" rx="1.5" />
  </svg>
);
export const IconArchive = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3" y="4" width="18" height="5" rx="1.5" /><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" />
  </svg>
);
export const IconActivity = (p: IconProps) => (
  <svg {...base(p)}><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>
);
export const IconLabel = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M3.8 11.2 11 4h7a2 2 0 0 1 2 2v7l-7.2 7.2a2.4 2.4 0 0 1-3.4 0l-5.6-5.6a2.4 2.4 0 0 1 0-3.4Z" />
    <circle cx="15.5" cy="8.5" r="1.4" fill="currentColor" stroke="none" />
  </svg>
);
export const IconTrash = (p: IconProps) => (
  <svg {...base(p)}><path d="M4 7h16M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12M10 11v5.5M14 11v5.5" /></svg>
);
export const IconPencil = (p: IconProps) => (
  <svg {...base(p)}><path d="M4 20h4.5L20 8.5a2.1 2.1 0 0 0-3-3L5.5 17 4 20ZM14.5 7l3 3" /></svg>
);
export const IconCopy = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4.8A1.8 1.8 0 0 1 3 13.2V4.8A1.8 1.8 0 0 1 4.8 3h8.4A1.8 1.8 0 0 1 15 4.8V5" />
  </svg>
);
export const IconDownload = (p: IconProps) => (
  <svg {...base(p)}><path d="M12 3v11m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>
);
export const IconUpload = (p: IconProps) => (
  <svg {...base(p)}><path d="M12 14V3m0 0 4 4m-4-4-4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>
);
export const IconTemplate = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3" y="3" width="18" height="6" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" />
    <path d="M15 13h6M15 17h6M15 21h6" />
  </svg>
);
export const IconArrowRight = (p: IconProps) => (
  <svg {...base(p)}><path d="M4 12h16m0 0-6-6m6 6-6 6" /></svg>
);
export const IconChevronLeft = (p: IconProps) => (
  <svg {...base(p)}><path d="m14.5 5.5-6.5 6.5 6.5 6.5" /></svg>
);
export const IconChevronRight = (p: IconProps) => (
  <svg {...base(p)}><path d="m9.5 5.5 6.5 6.5-6.5 6.5" /></svg>
);
export const IconFilter = (p: IconProps) => (
  <svg {...base(p)}><path d="M4 5h16l-6.2 7.2V19l-3.6-2v-4.8L4 5Z" /></svg>
);
export const IconImage = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" />
    <path d="m5 19 5.5-5.5a1.4 1.4 0 0 1 2 0L17 18m-2.5-2.5 1.6-1.6a1.4 1.4 0 0 1 2 0L21 16.8" />
  </svg>
);
export const IconAlert = (p: IconProps) => (
  <svg {...base(p)}><path d="M12 4 2.8 20h18.4L12 4Zm0 6v4.4M12 17.6v.2" /></svg>
);
export const IconHome = (p: IconProps) => (
  <svg {...base(p)}><path d="m3.5 11 8.5-7 8.5 7M6 9.5V20h12V9.5" /></svg>
);
