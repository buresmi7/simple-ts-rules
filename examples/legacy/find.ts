export function findAccount(account: any) {
  if (!account) throw new Error("Missing")
  console.log(account)
  return account.id
}
