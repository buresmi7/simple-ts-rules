import type { Ports } from "../application/ports.ts"
import { UserRow } from "../schemas/database/UserRow.ts"

export class DatabaseUnavailable extends Error {}

export type Database = {
  read(key: { corporate_id: string, user_id: string }): Promise<unknown>
}

export function userRepository(db: Database): Ports["loadUser"] {
  return async ({ userId, corporateId }) => {
    let raw: unknown
    try {
      raw = await db.read({ corporate_id: corporateId, user_id: userId })
    } catch (error) {
      if (!(error instanceof DatabaseUnavailable)) throw error
      return { ok: false, error: "Unavailable" }
    }
    if (raw === null) return { ok: false, error: "UserNotFound" }

    const row = UserRow.safeParse(raw)
    if (!row.success) return { ok: false, error: "InvalidData" }
    const { user_id, corporate_id, display_name } = row.data
    return { ok: true, value: { userId: user_id, corporateId: corporate_id, name: display_name } }
  }
}
