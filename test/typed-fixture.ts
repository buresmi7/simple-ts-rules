import type { Result } from "../examples/result"

export function broken(): boolean {
  return true
}

export function find(): Result<string, string> {
  return { ok: true, value: "test" }
}

find()
