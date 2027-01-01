// An application-level safeguard against accidental disclosure, not a sandbox.
type Scalar = string | number | boolean
const contents = new WeakMap<object, Scalar>()
const marker: unique symbol = Symbol("Secured")
const mask = "[REDACTED]"

class Protected<T extends Scalar> {
  // A nominal type tag. This field has no runtime value.
  declare readonly [marker]: T

  constructor(value: T) {
    contents.set(this, value)
    Object.freeze(this)
  }

  toString() { return mask }
  toJSON() { return mask }
  [Symbol.toPrimitive]() { return mask }
  [Symbol.for("nodejs.util.inspect.custom")]() { return mask }
}
Object.freeze(Protected.prototype)

export type Secured<T extends Scalar> = Protected<T>

// Called only after the underlying Zod validator has succeeded.
export function protect<T extends Scalar>(value: T): Secured<T> {
  return new Protected(value)
}

type Channel = {
  readonly allowedReasons: readonly string[]
  readonly audit: (event: Readonly<{ event: "private-output-attempt", reason: string }>) =>
    boolean | Promise<boolean>
  readonly write: (text: string) => void | Promise<void>
}
type PrintResult = { ok: true, value: null } |
  { ok: false, error: "Forbidden" | "AuditFailed" | "OutputFailed" }

// Construct only in trusted host code. Give the returned function to a specific
// output component. There is deliberately no function returning the raw value.
export function privateChannel({ allowedReasons, audit, write }: Channel) {
  const reasons = new Set(allowedReasons)
  return async function printPrivate(
    value: Secured<Scalar>, reason: string,
  ): Promise<PrintResult> {
    if (!contents.has(value) || typeof reason !== "string" || !reasons.has(reason))
      return { ok: false, error: "Forbidden" }
    try {
      if (await audit({ event: "private-output-attempt", reason }) !== true)
        return { ok: false, error: "AuditFailed" }
    } catch { return { ok: false, error: "AuditFailed" } }
    try {
      await write(String(contents.get(value)))
      return { ok: true, value: null }
    } catch { return { ok: false, error: "OutputFailed" } }
  }
}
