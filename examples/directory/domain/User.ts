import type { CorporateId, UserId } from "../schemas/core/ids.ts"

export type User = {
  userId: UserId
  corporateId: CorporateId
  name: string
}

export type DependencyFailure = "Unavailable" | "InvalidData"
export type Failure = "Forbidden" | "UserNotFound" | DependencyFailure
