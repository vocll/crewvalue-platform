import type { CoverageStatus } from '@shared/contracts/types'

const groupedNumberFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 4,
})

const groupedIntegerFormatter = new Intl.NumberFormat('en-IN')

const istDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export function formatCredits(value: number | null | undefined, fallback = 'Unknown'): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return fallback
  }
  return `${groupedNumberFormatter.format(value)} credits`
}

export function formatCreditsCompact(value: number | null | undefined, fallback = 'Unknown'): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return fallback
  }
  return groupedNumberFormatter.format(value)
}

export function formatCpad(
  cpad: number | null | undefined,
  acceptedDeliverablesCount: number,
  coverageStatus: CoverageStatus,
): string {
  if (acceptedDeliverablesCount === 0) {
    return 'N/A'
  }
  if (coverageStatus !== 'complete' || cpad === null || cpad === undefined || Number.isNaN(cpad)) {
    return 'Incomplete'
  }
  return `${groupedNumberFormatter.format(cpad)} credits`
}

export function formatInteger(value: number | null | undefined, fallback = 'Unknown'): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return fallback
  }
  return groupedIntegerFormatter.format(value)
}

export function formatDurationMs(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Unknown'
  }
  if (value < 1000) {
    return `${groupedIntegerFormatter.format(value)} ms`
  }
  return `${groupedNumberFormatter.format(value / 1000)} s`
}

export function formatTimestampIST(
  iso: string | null | undefined,
  fallback = 'Not available',
): string {
  if (!iso) {
    return fallback
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return `${istDateTimeFormatter.format(date)} IST`
}

export function truncateId(value: string | null | undefined, length = 12): string {
  if (!value) return 'Unknown'
  return value.length <= length ? value : `${value.slice(0, length)}…`
}
