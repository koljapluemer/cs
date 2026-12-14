import { globSync, readFileSync } from 'node:fs'
import { currentRecords, newestVersion, parseRecord } from '../src/model.ts'

const loadAll = () => globSync('data/**/*.json').map((file) => parseRecord(file.slice('data/'.length, -'.json'.length), JSON.parse(readFileSync(file, 'utf8'))))

/** The records in the working tree, without superseded and retracted ones. */
export const loadCurrent = () => currentRecords(loadAll())

/** The newest version of a record, so tools also accept the original ID. */
export const newestId = (recordId: string) => newestVersion(loadAll())(recordId)
