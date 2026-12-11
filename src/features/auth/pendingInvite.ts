// An invite link opened before signing in. The signed-out side has no club or
// challenge pages, so the link would land on the welcome screen and be lost;
// it is kept here and opened once the reader is in.

// The in-app path of a club or challenge invite in `url`, or null for any
// other link. Only these two are kept: anything else simply opens the app.
export function invitePathFrom(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /(?:^|\/)(club|challenge)\/join\?(?:[^#]*&)?code=([A-Za-z0-9]{4,16})/.exec(url);
  return match ? `/${match[1]}/join?code=${match[2].toUpperCase()}` : null;
}

let pending: string | null = null;

export function keepInvite(url: string | null | undefined) {
  const path = invitePathFrom(url);
  if (path) pending = path;
}

// The kept invite, once; null when there is none.
export function takeInvite(): string | null {
  const path = pending;
  pending = null;
  return path;
}
