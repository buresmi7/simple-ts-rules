import type { AccountId } from "./schemas/account-id.ts"
import { loadAccount } from "./adapters/load-account.ts"
import { findAccount } from "./domain/find-account.ts"
import type { Result } from "../result.ts"

type Failure = "InvalidData" | "Unavailable" | "Missing"
export async function accountId(
  read: () => Promise<unknown>,
): Promise<Result<AccountId, Failure>> {
  const account = await loadAccount(read)
  if (!account.ok) return account
  return findAccount(account.value)
}
