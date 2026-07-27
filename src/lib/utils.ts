import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { formatDistanceToNowStrict, format } from 'date-fns'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export const relative = (iso: string | null) =>
  iso ? `${formatDistanceToNowStrict(new Date(iso))} ago` : '—'

export const stamp = (iso: string | null) =>
  iso ? format(new Date(iso), 'd MMM yyyy, HH:mm') : '—'

/** Frame numbers read like a contact sheet: 001, 002, ... */
export const frameNo = (n: number) => String(n).padStart(3, '0')

/** Short, human-checkable hash of a seed. Used as the frame's slug. */
export const seedSlug = (seed: number) => seed.toString(36).toUpperCase().slice(-6)

export const bytes = (n: number | null) => {
  if (!n) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let v = n
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++ }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export const ms = (n: number | null) => (n == null ? '—' : n < 1000 ? `${n}ms` : `${(n / 1000).toFixed(1)}s`)

/** 32-bit seed, safe for the deterministic PRNG on the server. */
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

export function groupBy<T, K extends string>(items: T[], key: (item: T) => K) {
  return items.reduce((acc, item) => {
    const k = key(item)
    ;(acc[k] ??= []).push(item)
    return acc
  }, {} as Record<K, T[]>)
}

export const pluralise = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`
