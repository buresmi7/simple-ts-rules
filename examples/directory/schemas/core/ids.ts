import { z } from "zod"

const IdFormat = z.string().length(40)
export const UserId = IdFormat.brand<"UserId">()
export type UserId = z.output<typeof UserId>

export const CorporateId = IdFormat.brand<"CorporateId">()
export type CorporateId = z.output<typeof CorporateId>
