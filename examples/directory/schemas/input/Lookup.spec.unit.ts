import type { Lookup } from "./Lookup.ts"

function checkIds({ userId, corporateId }: Lookup) {
  // @ts-expect-error Po validaci nelze zaměnit uživatele a firmu.
  const swapped: Lookup = { userId: corporateId, corporateId: userId }
}
