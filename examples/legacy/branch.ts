export function permission(active: boolean, paid: boolean, admin: boolean) {
  if (active) {
    if (paid) {
      if (admin) return "edit"
      return "read"
    }
  }
  return "deny"
}
