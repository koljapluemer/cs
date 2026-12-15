// The URL holds the whole view, so that any view can be shared and the browser's Back button undoes the last step:
//   #question/sleep-and-memory?open=claim/naps-help-recall&show=sources&about=paper/smith-2024&without=paper:paper/smith-2024
//   #?view=map&about=question/sleep-and-memory
import { useEffect, useState } from 'react'
import { newest } from './store.ts'

export type Url = { question: string; params: URLSearchParams; trail: string[] }

/** The records the reader came through to the open details. Kept beside the URL, because a shared link has no past. */
type Entry = { trail?: string[] } | null

function read(): Url {
  const [question, query] = decodeURIComponent(location.hash.slice(1)).split('?')
  return { question: newest(question), params: new URLSearchParams(query), trail: (history.state as Entry)?.trail ?? [] }
}

export function go(hash: string, trail: string[] = []) {
  if (hash === location.hash) return
  location.hash = hash
  history.replaceState({ trail } satisfies Entry, '')
}

/** IDs only hold characters that are safe in a URL, so it stays readable. */
export const hashFor = (path: string, entries: [string, string][]) => `#${path}${entries.length ? `?${entries.map(([k, v]) => `${k}=${v}`).join('&')}` : ''}`

export function useUrl(): Url {
  const [url, setUrl] = useState(read)
  useEffect(() => {
    const update = () => setUrl(read())
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  return url
}
