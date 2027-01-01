import { z } from "zod"
import { CorporateId, UserId } from "../../core/ids.ts"

export const Membership = z.object({
  subject: UserId,
  company: CorporateId,
  active: z.boolean(),
})
export type Membership = z.output<typeof Membership>
