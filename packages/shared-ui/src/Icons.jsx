import React from 'react';

function base({ size = 16, className, children, filled = false, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={filled ? undefined : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      {children}
    </svg>
  );
}

export function NoteIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M9 18V6l10-2v11" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="15" r="2.5" />
    </>
  )});
}

export function SettingsIcon(props) {
  return base({ ...props, children: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" />
    </>
  )});
}

export function SunIcon(props) {
  return base({ ...props, children: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  )});
}

export function MoonIcon(props) {
  return base({ ...props, children: (
    <path d="M20 13.5A8 8 0 0 1 10.5 4 8 8 0 1 0 20 13.5Z" />
  )});
}

export function PlayIcon(props) {
  return (
    <svg width={props.size ?? 16} height={props.size ?? 16} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={props.className}>
      <path d="M8 5.5v13l11-6.5-11-6.5Z" />
    </svg>
  );
}

export function PauseIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M9 5v14M15 5v14" />
    </>
  )});
}

export function DownloadIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M12 3v11m0 0 4-4m-4 4-4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </>
  )});
}

export function PencilIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4.5 1.5L5 15 16.5 3.5Z" />
    </>
  )});
}

export function RetryIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M3 12a9 9 0 1 0 2.6-6.4" />
      <path d="M3 4v5h5" />
    </>
  )});
}

export function XIcon(props) {
  return base({ ...props, children: (
    <path d="M6 6l12 12M18 6 6 18" />
  )});
}

export function SearchIcon(props) {
  return base({ ...props, children: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  )});
}

export function ArrowUpIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M12 19V5m0 0-6 6m6-6 6 6" />
    </>
  )});
}

export function ArrowDownIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M12 5v14m0 0 6-6m-6 6-6-6" />
    </>
  )});
}

export function ListIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
    </>
  )});
}

export function GridIcon(props) {
  return base({ ...props, children: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  )});
}

export function CheckIcon(props) {
  return base({ ...props, children: (
    <path d="m4.5 12.5 5 5 10-11" />
  )});
}

export function AlertIcon(props) {
  return base({ ...props, children: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5V13" />
      <path d="M12 16.5h.01" />
    </>
  )});
}

export function ChevronDownIcon(props) {
  return base({ ...props, children: (
    <path d="m6 9 6 6 6-6" />
  )});
}

export function FolderIcon(props) {
  return base({ ...props, children: (
    <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2.5h7A1.5 1.5 0 0 1 19 9v7.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 16.5v-10Z" />
  )});
}

export function FolderOpenIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2.5h7A1.5 1.5 0 0 1 19 9H3v7.5" />
      <path d="M3 9h16v7.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 16.5V9Z" opacity="0" />
    </>
  )});
}

export function PrevIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M19 19 9 12l10-7v14Z" />
      <path d="M5 5v14" />
    </>
  )});
}

export function NextIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M5 5l10 7-10 7V5Z" />
      <path d="M19 5v14" />
    </>
  )});
}

export function ShuffleIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M3 7h3.5c2 0 3.5.8 4.8 2.4l3.4 4.2c1.3 1.6 2.8 2.4 4.8 2.4H21" />
      <path d="m18 13 3 3-3 3" />
      <path d="M3 17h3.5c1.2 0 2.2-.3 3.1-.8" />
      <path d="M14.2 7.8c.9-.5 1.9-.8 3.1-.8H21" />
      <path d="m18 4 3 3-3 3" />
    </>
  )});
}

export function RepeatIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11V9a3 3 0 0 1 3-3h15" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v2a3 3 0 0 1-3 3H3" />
    </>
  )});
}

export function VolumeIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M11 5 6.5 8.5H3v7h3.5L11 19V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </>
  )});
}

export function VolumeMuteIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M11 5 6.5 8.5H3v7h3.5L11 19V5Z" />
      <path d="m16 9 5 6" />
      <path d="m21 9-5 6" />
    </>
  )});
}

export function ClipboardIcon(props) {
  return base({ ...props, children: (
    <>
      <rect x="8" y="3" width="8" height="4" rx="1" />
      <path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
    </>
  )});
}

export function EyeIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.75" />
    </>
  )});
}

export function TrashIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M4 7h16" />
      <path d="M9 7V4.5h6V7" />
      <path d="M6.5 7l.8 12a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-12" />
      <path d="M10 11v5.5" />
      <path d="M14 11v5.5" />
    </>
  )});
}

export function DiscIcon(props) {
  return base({ ...props, children: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 3a9 9 0 0 1 9 9" opacity="0.35" />
    </>
  )});
}

export function MusicIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M9 18V5.5l11-2V16" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </>
  )});
}

export function SparklesIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" />
      <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
    </>
  )});
}

export function HomeIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.5 20v-5.5h5V20" />
    </>
  )});
}

export function InboxIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M3.5 13.5 6 5h12l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19v-5.5Z" />
      <path d="M3.5 13.5H8l1.2 2.5h5.6l1.2-2.5h4.5" />
    </>
  )});
}

export function LayersIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="m12 3 8.5 4.5L12 12 3.5 7.5 12 3Z" />
      <path d="m3.5 12 8.5 4.5 8.5-4.5" />
      <path d="m3.5 16.5 8.5 4.5 8.5-4.5" />
    </>
  )});
}

export function UploadIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M12 16V5m0 0-4 4m4-4 4 4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </>
  )});
}

export function ExternalLinkIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
    </>
  )});
}

export function SlidersIcon(props) {
  return base({ ...props, children: (
    <>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  )});
}
