import { createApp } from "./bootstrap/createApp.ts"
import { UserId } from "./schemas/core/ids.ts"

const actorId = UserId.parse("a".repeat(40))
const corporateId = "c".repeat(40)
const userId = "u".repeat(40)

const lookup = createApp(
  {
    async read(key) {
      if (key.user_id !== userId || key.corporate_id !== corporateId) return null
      return { ...key, display_name: "Eva" }
    },
  },
  {
    async membership(request) {
      const active = request.subject === actorId && request.company === corporateId
      return { ...request, active }
    },
  },
)

console.log(await lookup({ userId, corporateId }, actorId))
