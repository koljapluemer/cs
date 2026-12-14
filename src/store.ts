import { currentRecords, parseRecord, type AnyRecord, type RecordOf, type RecordType } from './model.ts'

const files = import.meta.glob('../data/**/*.json', { eager: true, import: 'default' })
const all = Object.entries(files).map(([path, json]) => parseRecord(path.replace('../data/', '').replace(/\.json$/, ''), json))

export const records = new Map<string, AnyRecord>(currentRecords(all).map((r) => [r.id, r]))

export const ofType = <T extends RecordType>(type: T) => [...records.values()].filter((r) => r.type === type) as unknown as RecordOf<T>[]
export const get = <T extends RecordType>(type: T, id: string | undefined) => {
  const r = id ? records.get(id) : undefined
  return r?.type === type ? (r as unknown as RecordOf<T>) : undefined
}

export const assertions = ofType('assertion')
export const about = (id: string, ...predicates: string[]) => assertions.filter((a) => a.subject === id && (!predicates.length || predicates.includes(a.predicate)))

export function labelOf(id: string): string {
  const r = records.get(id)
  if (!r) return id
  return r.type === 'assertion' ? (r.reason ?? r.predicate) : r.label
}
