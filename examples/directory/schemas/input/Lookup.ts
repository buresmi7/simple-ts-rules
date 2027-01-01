import { z } from "zod"
import { CorporateId, UserId } from "../core/ids.ts"

export const Lookup = z.strictObject({ userId: UserId, corporateId: CorporateId })
export type Lookup = z.output<typeof Lookup>
