import { getUser } from "../api/getUser.ts"
import { directoryClient, type DirectorySdk } from "../external-api-connectors/directoryClient.ts"
import { userRepository, type Database } from "../repository/userRepository.ts"
import type { UserId } from "../schemas/core/ids.ts"

export function createApp(db: Database, sdk: DirectorySdk) {
  const ports = { hasAccess: directoryClient(sdk), loadUser: userRepository(db) }
  return (raw: unknown, actorId: UserId) => getUser(raw, actorId, ports)
}
