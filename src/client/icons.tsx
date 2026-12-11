/**
 * Inline glyphs.
 *
 * Hand-drawn 14px paths keep the panel free of icon-package dependencies: the
 * bundle then only requires React from the platform module table.
 */
import * as React from 'react'

/** Shared props of every glyph. */
export interface IconProps {
  size?: number
}

function frame(size: number, children: React.ReactNode): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function UnlockIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <rect x="3" y="7" width="10" height="6.5" rx="1.4" />
      <path d="M5.5 7V5.2A2.5 2.5 0 0 1 10.4 4.4" />
    </>,
  )
}

export function LockIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <rect x="3" y="7" width="10" height="6.5" rx="1.4" />
      <path d="M5.5 7V5.4a2.5 2.5 0 0 1 5 0V7" />
    </>,
  )
}

export function PinIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <path d="M6 2.5h4l-.6 3.2 1.6 1.6H5l1.6-1.6z" />
      <path d="M8 7.3v6.2" />
    </>,
  )
}

export function PlusIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(size, <path d="M8 3v10M3 8h10" />)
}

export function BackIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(size, <path d="M10 3.5 5.5 8 10 12.5" />)
}

export function ChevronIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(size, <path d="M6 3.5 10.5 8 6 12.5" />)
}

export function MoreIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <circle cx="3.4" cy="8" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12.6" cy="8" r="0.9" fill="currentColor" stroke="none" />
    </>,
  )
}

export function SparkleIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <path d="M8 2.4l1.15 3.1 3.1 1.15-3.1 1.15L8 10.9 6.85 7.8 3.75 6.65l3.1-1.15z" />
      <path d="M12 11.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" />
    </>,
  )
}

export function SearchIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <circle cx="7" cy="7" r="3.6" />
      <path d="M9.8 9.8 12.8 12.8" />
    </>,
  )
}

export function CopyIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <rect x="5.4" y="5.4" width="7.2" height="7.2" rx="1.2" />
      <path d="M10.6 5.4V4.2A1.2 1.2 0 0 0 9.4 3H4.2A1.2 1.2 0 0 0 3 4.2v5.2a1.2 1.2 0 0 0 1.2 1.2h1.2" />
    </>,
  )
}

export function TrashIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <path d="M3.4 5h9.2" />
      <path d="M6.4 5V3.6h3.2V5" />
      <path d="M4.6 5l.5 7.1a1 1 0 0 0 1 .9h3.8a1 1 0 0 0 1-.9L11.4 5" />
    </>,
  )
}

export function MoveIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <path d="M3 5.5h4l1 1.4h5v5.1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M3 5.5V3.9a1 1 0 0 1 1-1h2.4l1 1.3" />
    </>,
  )
}

export function CloseIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(size, <path d="M4 4l8 8M12 4l-8 8" />)
}

export function PanelLeftIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <rect x="2.2" y="3" width="11.6" height="10" rx="1.6" />
      <path d="M6.2 3v10" />
    </>,
  )
}

export function BoardIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.6" />
      <path d="M5.2 5.4h5.6M5.2 8h4.2M5.2 10.6h3" />
    </>,
  )
}

export function ModeIcon({ size = 14 }: IconProps): React.ReactElement {
  return frame(
    size,
    <>
      <path d="M2.6 5.4V3.4h2" />
      <path d="M13.4 10.6v2h-2" />
      <path d="M3.6 3.9 12.4 12.1" />
    </>,
  )
}
