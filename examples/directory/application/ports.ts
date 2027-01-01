import type { Result } from "../../result.ts"
import type { DependencyFailure, User } from "../domain/User.ts"
import type { CorporateId, UserId } from "../schemas/core/ids.ts"
import type { Lookup } from "../schemas/input/Lookup.ts"

export type Ports = {
  hasAccess(actorId: UserId, corporateId: CorporateId): Promise<Result<boolean, DependencyFailure>>
  loadUser(input: Lookup): Promise<Result<User, DependencyFailure | "UserNotFound">>
}
