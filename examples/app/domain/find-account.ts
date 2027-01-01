import type { AccountId } from "../schemas/account-id.ts"
import type { Result } from "../../result.ts"

type Account = { id: AccountId }

export function findAccount(
  account: Account | null
): Result<AccountId, "Missing"> {
  if (!account) return { ok: false, error: "Missing" }
  return { ok: true, value: account.id }
}
