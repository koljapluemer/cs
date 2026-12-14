import { globSync, readFileSync } from 'node:fs'
import { currentRecords, parseRecord } from '../src/model.ts'

/** The records in the working tree, without superseded and retracted ones. */
export const loadCurrent = () =>
  currentRecords(globSync('data/**/*.json').map((file) => parseRecord(file.slice('data/'.length, -'.json'.length), JSON.parse(readFileSync(file, 'utf8')))))
