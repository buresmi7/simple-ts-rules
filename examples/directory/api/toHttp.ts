import type { Result } from "../../result.ts"
import type { Failure, User } from "../domain/User.ts"
import { UserResponse } from "../schemas/output/UserResponse.ts"

type ApiFailure = Failure | "InvalidInput" | "Unexpected"

const status = {
  InvalidInput: 400,
  Forbidden: 403,
  UserNotFound: 404,
  Unavailable: 503,
  InvalidData: 500,
  Unexpected: 500,
} satisfies Record<ApiFailure, number>

function failure(error: ApiFailure) {
  const code = status[error]
  return { status: code, body: { error: code === 500 ? "InternalError" : error } }
}

export function toHttp(result: Result<User, ApiFailure>) {
  if (!result.ok) return failure(result.error)
  const { userId, name } = result.value
  const response = UserResponse.safeParse({ userId, name })
  if (!response.success) return failure("InvalidData")
  return { status: 200, body: response.data }
}
