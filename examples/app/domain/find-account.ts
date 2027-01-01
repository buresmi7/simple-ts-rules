import type { Result } from "../../result.ts"

type Account = { id: string }

export function findAccount(
  account: Account | null
): Result<string, "Missing"> {
  if (!account) return { ok: false, error: "Missing" }
  return { ok: true, value: account.id }
}
