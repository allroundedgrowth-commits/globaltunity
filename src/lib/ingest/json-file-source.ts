import { readFile } from 'node:fs/promises'
import type { OpportunitySource } from './types'

/** Curated JSON file: either an array of records or { "records": [...] }. */
export class JsonFileSource implements OpportunitySource {
  readonly name: string
  constructor(private readonly path: string) {
    this.name = `file:${path}`
  }

  async *records(): AsyncIterable<unknown> {
    const data = JSON.parse(await readFile(this.path, 'utf8')) as unknown
    const list = Array.isArray(data) ? data : (data as { records?: unknown[] })?.records
    if (!Array.isArray(list)) throw new Error(`${this.path}: expected an array or { "records": [...] }`)
    yield* list
  }
}

/** In-memory source, used by tests and by admin bulk paste. */
export class ArraySource implements OpportunitySource {
  constructor(readonly name: string, private readonly list: unknown[]) {}
  async *records(): AsyncIterable<unknown> {
    yield* this.list
  }
}
