import { useEffect, useState } from 'react'

export interface Loaded<T> {
  data: T | null
  error: string | null
  loading: boolean
}

// Runs load() whenever key changes and aborts the previous request.
export function useLoad<T>(key: string, load: (signal: AbortSignal) => Promise<T>): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ data: null, error: null, loading: true })
  useEffect(() => {
    const ctrl = new AbortController()
    setState((s) => ({ data: s.data, error: null, loading: true }))
    load(ctrl.signal).then(
      (data) => setState({ data, error: null, loading: false }),
      (err: unknown) => {
        if (ctrl.signal.aborted) return
        setState({ data: null, error: err instanceof Error ? err.message : String(err), loading: false })
      },
    )
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

export function useHash(): [string, URLSearchParams] {
  const read = () => window.location.hash.replace(/^#/, '') || '/'
  const [hash, setHash] = useState(read)
  useEffect(() => {
    const on = () => setHash(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const [path, query = ''] = hash.split('?')
  return [path, new URLSearchParams(query)]
}

// cleanInput is the one place that makes a typed or pasted filter value
// forgiving. It drops surrounding spaces and quotes and, for a pasted link
// (Solscan, GeckoTerminal…), keeps the last path segment. Named values such as
// a DEX ID match in any case, so they are lowercased; base58 addresses are
// case-sensitive and keep their case. The API applies the same case rule.
export function cleanInput(raw: string, kind: 'name' | 'address'): string | undefined {
  let v = raw.trim().replace(/^["'`]+|["'`]+$/g, '').trim()
  if (/^https?:\/\//i.test(v)) {
    try {
      v = new URL(v).pathname.split('/').filter(Boolean).pop() ?? ''
    } catch {
      // Not a valid link: leave it for the API to reject.
    }
  }
  if (kind === 'name') v = v.toLowerCase()
  return v || undefined
}

// hashHref builds an in-app link ("#/trades?wallet=…"), dropping empty params.
export function hashHref(path: string, params?: Record<string, string | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params ?? {})) if (v) q.set(k, v)
  const s = q.toString()
  return '#' + path + (s ? `?${s}` : '')
}

export function go(path: string, params?: Record<string, string | undefined>) {
  window.location.hash = hashHref(path, params)
}
