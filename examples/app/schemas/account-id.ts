import { z } from "zod"

export const AccountId = z.string().min(1).brand<"AccountId">()
export type AccountId = z.output<typeof AccountId>
