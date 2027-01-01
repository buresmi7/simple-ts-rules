import { AccountId } from "../schemas/account-id.ts"
import { z } from "zod"
import type { Result } from "../../result.ts"
import { protect } from "../secured.ts"

const Email = z.email().transform(value => protect(value))
export const AccountSchema = z.strictObject({
  id: AccountId,
  email: Email,
})
export type Account = z.output<typeof AccountSchema>

export async function loadAccount(
  read: () => Promise<unknown>,
): Promise<Result<Account | null, "InvalidData" | "Unavailable">> {
  try {
    const raw = await read()
    if (raw === null) return { ok: true, value: null }
    const result = AccountSchema.safeParse(raw)
    if (!result.success) return { ok: false, error: "InvalidData" }
    return { ok: true, value: result.data }
  } catch {
    return { ok: false, error: "Unavailable" }
  }
}
