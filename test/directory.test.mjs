import { DatabaseUnavailable } from "../examples/directory/repository/userRepository.ts"
import { DirectoryUnavailable } from "../examples/directory/external-api-connectors/directoryClient.ts"
import assert from "node:assert/strict"
import test from "node:test"
import { createApp } from "../examples/directory/bootstrap/createApp.ts"
import { UserId } from "../examples/directory/schemas/core/ids.ts"

const actorId = UserId.parse("a".repeat(40))
const corporateId = "c".repeat(40)
const userId = "u".repeat(40)
const input = { userId, corporateId }
const row = { user_id: userId, corporate_id: corporateId, display_name: "Eva", secret: "private" }
const access = { subject: actorId, company: corporateId, active: true }

function fixture({ read = async () => row, membership = async () => access } = {}) {
  const calls = []
  const lookup = createApp(
    {
      async read(key) {
        calls.push(["db", key])
        return read(key)
      },
    },
    {
      async membership(request) {
        calls.push(["sdk", request])
        return membership(request)
      },
    },
  )
  return { lookup, calls }
}

test("Oprávnění vychází z identity volajícího, dotaz z obou ID a odpověď jen z veřejných polí", async () => {
  const { lookup, calls } = fixture()
  assert.deepEqual(await lookup(input, actorId), { status: 200, body: { userId, name: "Eva" } })
  assert.deepEqual(calls, [
    ["sdk", { subject: actorId, company: corporateId }],
    ["db", { corporate_id: corporateId, user_id: userId }],
  ])
})

test("Chybné ID nebo podvržená identita zastaví požadavek před voláním závislostí", async () => {
  const { lookup, calls } = fixture()
  for (const raw of [{ ...input, userId: "" }, { ...input, corporateId: "x" }, { ...input, actorId: userId }]) {
    assert.deepEqual(await lookup(raw, actorId), { status: 400, body: { error: "InvalidInput" } })
  }
  assert.deepEqual(calls, [])
})

test("Ani dvě platná ID nepovolí čtení v cizí firmě", async () => {
  const { lookup, calls } = fixture({
    membership: async request => ({ ...request, active: false }),
  })
  const swapped = { userId: corporateId, corporateId: userId }
  assert.deepEqual(await lookup(swapped, actorId), { status: 403, body: { error: "Forbidden" } })
  assert.deepEqual(calls, [["sdk", { subject: actorId, company: userId }]])
})

test("Neplatné nebo cizí potvrzení členství zastaví čtení", async () => {
  for (const reply of [{ ...access, active: "false" }, { ...access, subject: userId }, { ...access, company: userId }]) {
    const { lookup, calls } = fixture({ membership: async () => reply })
    assert.deepEqual(await lookup(input, actorId), { status: 500, body: { error: "InternalError" } })
    assert.equal(calls.length, 1)
  }
})

test("Pouze chybějící záznam znamená 404", async () => {
  const { lookup } = fixture({ read: async () => null })
  assert.deepEqual(await lookup(input, actorId), { status: 404, body: { error: "UserNotFound" } })
})

test("Vadný záznam, jiná firma i jiný uživatel skončí bez úniku dat", async () => {
  for (const record of [{ ...row, display_name: 0 }, { ...row, corporate_id: actorId }, { ...row, user_id: actorId }]) {
    const { lookup } = fixture({ read: async () => record })
    assert.deepEqual(await lookup(input, actorId), { status: 500, body: { error: "InternalError" } })
  }
})

test("Výpadek SDK nebo DB vrátí 503 bez podrobností výjimky", async () => {
  const membership = async () => { throw new DirectoryUnavailable("private SDK details") }
  const read = async () => { throw new DatabaseUnavailable("private DB details") }
  for (const dependencies of [{ membership }, { read }]) {
    const { lookup } = fixture(dependencies)
    assert.deepEqual(await lookup(input, actorId), { status: 503, body: { error: "Unavailable" } })
  }
})

test("Neočekávaná chyba se nezamění za výpadek služby", async () => {
  const fail = async () => { throw new TypeError("private details") }
  for (const dependencies of [{ membership: fail }, { read: fail }]) {
    const { lookup } = fixture(dependencies)
    assert.deepEqual(await lookup(input, actorId), { status: 500, body: { error: "InternalError" } })
  }
})
