import { z } from "zod"
import { CorporateId, UserId } from "../core/ids.ts"

export const UserRow = z.object({
  user_id: UserId,
  corporate_id: CorporateId,
  display_name: z.string().min(1),
})
export type UserRow = z.output<typeof UserRow>
