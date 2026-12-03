export function BrandIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sfpi-brand-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0176D3" />
          <stop offset="100%" stop-color="#00A1E0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#sfpi-brand-bg)" />
      <rect x="13" y="11" width="28" height="36" rx="4" fill="#FFFFFF" />
      <line
        x1="19"
        y1="20"
        x2="35"
        y2="20"
        stroke="#0176D3"
        stroke-width="3"
        stroke-linecap="round"
      />
      <line
        x1="19"
        y1="27"
        x2="31"
        y2="27"
        stroke="#0176D3"
        stroke-width="3"
        stroke-linecap="round"
      />
      <line
        x1="19"
        y1="34"
        x2="27"
        y2="34"
        stroke="#0176D3"
        stroke-width="3"
        stroke-linecap="round"
      />
      <circle cx="41" cy="39" r="10" fill="#032D60" stroke="#FFFFFF" stroke-width="3.5" />
      <line
        x1="48.5"
        y1="46.5"
        x2="55"
        y2="53"
        stroke="#FFFFFF"
        stroke-width="4.5"
        stroke-linecap="round"
      />
      <path
        d="M37 35.5 A 5.5 5.5 0 0 1 42.5 34"
        fill="none"
        stroke="#90D0FE"
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function SunIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="3.2" stroke="currentColor" stroke-width="1.4" />
      <path
        d="M8 1.5V2.8M8 13.2V14.5M1.5 8H2.8M13.2 8H14.5M3.4 3.4L4.35 4.35M11.65 11.65L12.6 12.6M12.6 3.4L11.65 4.35M4.35 11.65L3.4 12.6"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M13.2 9.95A5.5 5.5 0 0 1 6.05 2.8a5.5 5.5 0 1 0 7.15 7.15Z"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function RefreshIcon({ spinning = false }: { spinning?: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      class={spinning ? 'sfpi-spin' : undefined}
      aria-hidden="true"
    >
      <path
        d="M13.5 8A5.5 5.5 0 1 1 11.89 4.11L13.5 5.75"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M13.5 2.5V5.75H10.25"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2.5V10.25M8 10.25L5 7.25M8 10.25L11 7.25"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M2.75 11.75V12.5C2.75 13.05 3.2 13.5 3.75 13.5H12.25C12.8 13.5 13.25 13.05 13.25 12.5V11.75"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.75 4.25H13.25M6 4.25V2.75H10V4.25M4.5 4.25L5.1 13.25H10.9L11.5 4.25"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function MinimizeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8.5H12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    </svg>
  );
}

export function ExpandIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M9.5 2.75H13.25V6.5M6.5 13.25H2.75V9.5M13 3L9 7M3 13L7 9"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4 4L12 12M12 4L4 12"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.5" />
      <path
        d="M10.5 10.5L13.5 13.5"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function CopyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect
        x="5.25"
        y="5.25"
        width="8"
        height="8"
        rx="1.5"
        stroke="currentColor"
        stroke-width="1.4"
      />
      <path
        d="M10.75 5.25V3.75C10.75 3.2 10.3 2.75 9.75 2.75H3.75C3.2 2.75 2.75 3.2 2.75 3.75V9.75C2.75 10.3 3.2 10.75 3.75 10.75H5.25"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.5 8.5L6.5 11.5L12.5 4.5"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function ChevronIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      class={collapsed ? 'sfpi-chevron sfpi-chevron-collapsed' : 'sfpi-chevron'}
      aria-hidden="true"
    >
      <path
        d="M4.5 6L8 9.5L11.5 6"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function CrosshairIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="4.5" stroke="currentColor" stroke-width="1.4" />
      <path
        d="M8 1.5V3.5M8 12.5V14.5M1.5 8H3.5M12.5 8H14.5"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
      />
      <circle cx="8" cy="8" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function ExternalLinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M9.5 2.75H13.25V6.5M13 3L7.5 8.5"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M11.5 9.25V12.25C11.5 12.8 11.05 13.25 10.5 13.25H3.75C3.2 13.25 2.75 12.8 2.75 12.25V5.5C2.75 4.95 3.2 4.5 3.75 4.5H6.75"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function TerminalIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 4.5L6.5 8L3 11.5M8 11.5H13"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}
