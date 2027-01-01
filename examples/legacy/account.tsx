type User = { name?: string }

export function Greeting({ user }: { user: User }) {
  return <h2>{user.name!.toUpperCase()}</h2>
}
