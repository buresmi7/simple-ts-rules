import type { Ports } from "../application/ports.ts"
import { Membership } from "../schemas/external/directory/Membership.ts"

export class DirectoryUnavailable extends Error {}

export type DirectorySdk = {
  membership(request: { subject: string, company: string }): Promise<unknown>
}

export function directoryClient(sdk: DirectorySdk): Ports["hasAccess"] {
  return async (actorId, corporateId) => {
    let raw: unknown
    try {
      raw = await sdk.membership({ subject: actorId, company: corporateId })
    } catch (error) {
      if (!(error instanceof DirectoryUnavailable)) throw error
      return { ok: false, error: "Unavailable" }
    }

    const result = Membership.safeParse(raw)
    if (!result.success) return { ok: false, error: "InvalidData" }
    const { subject, company, active } = result.data
    if (subject !== actorId || company !== corporateId) {
      return { ok: false, error: "InvalidData" }
    }
    return { ok: true, value: active }
  }
}
