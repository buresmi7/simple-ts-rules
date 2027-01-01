import type { Result } from "../../result.ts"
import type { Failure, User } from "../domain/User.ts"
import type { UserId } from "../schemas/core/ids.ts"
import type { Lookup } from "../schemas/input/Lookup.ts"
import type { Ports } from "./ports.ts"

export async function findUser(
  input: Lookup,
  actorId: UserId,
  ports: Ports,
): Promise<Result<User, Failure>> {
  const access = await ports.hasAccess(actorId, input.corporateId)
  if (!access.ok) return access
  if (!access.value) return { ok: false, error: "Forbidden" }

  const result = await ports.loadUser(input)
  if (!result.ok) return result
  const user = result.value
  if (user.corporateId !== input.corporateId || user.userId !== input.userId) {
    return { ok: false, error: "InvalidData" }
  }
  return result
}
