import { z } from "zod"
import { UserId } from "../core/ids.ts"

export const UserResponse = z.object({ userId: UserId, name: z.string().min(1) })
export type UserResponse = z.output<typeof UserResponse>
