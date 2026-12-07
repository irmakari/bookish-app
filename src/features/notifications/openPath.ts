// Where a tapped notification opens, from the inbox and from a push alike.
// The server sends challenge invites to '/profile', where the invite card
// sits far down the page; they open the invites page instead, with the
// invite at the top. Done here rather than on the server so notifications
// already sent open the right page too.
export function openPathFor(kind: unknown, path: unknown): string | null {
  if (kind === 'invite') return '/challenge/invites';
  return typeof path === 'string' && path.startsWith('/') ? path : null;
}
