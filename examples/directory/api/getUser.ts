import { findUser } from "../application/findUser.ts"
import type { Ports } from "../application/ports.ts"
import type { UserId } from "../schemas/core/ids.ts"
import { Lookup } from "../schemas/input/Lookup.ts"
import { toHttp } from "./toHttp.ts"

// actorId předává ověřovací middleware po kontrole identity.
export async function getUser(raw: unknown, actorId: UserId, ports: Ports) {
  try {
    const input = Lookup.safeParse(raw)
    if (!input.success) return toHttp({ ok: false, error: "InvalidInput" })
    const result = await findUser(input.data, actorId, ports)
    return toHttp(result)
  } catch {
    return toHttp({ ok: false, error: "Unexpected" })
  }
}
