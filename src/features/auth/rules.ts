// What the sign-in, sign-up and reset forms accept, kept apart from Supabase
// so the rules can be tested on their own.

export const MIN_PASSWORD_LENGTH = 8;

// A username as profiles keep it (the same check as the database's).
export const HANDLE = /^[a-z0-9._]{3,20}$/;

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// A username as it is kept on profiles, with or without a leading @.
export function isValidUsername(value: string) {
  return /^@?[a-z0-9._]{3,20}$/i.test(value.trim());
}

// What the sign-in field holds: an email has an @ that is not its first
// letter; anything else ("lale", "@lale") is a username.
export function isEmailLogin(value: string) {
  const trimmed = value.trim();
  return trimmed.includes('@') && !trimmed.startsWith('@');
}

// The code from a confirmation or reset email: digits only.
export function isEmailCode(code: string) {
  return /^\d{6,10}$/.test(code.trim());
}

// Which message a request that never got a proper answer gets. Status 0
// means it never reached the server: the reader's connection. A 5xx means
// the server was slow or down, which the reader cannot fix; when the request
// sends an email (a code), the email often still arrives a little later.
export function fetchFailure(status: number | undefined, sendsEmail = false): 'offline' | 'server' | 'slowEmail' {
  if (!status) return 'offline';
  return sendsEmail ? 'slowEmail' : 'server';
}

// Letters a username cannot hold, written the nearest way it can:
// "İrmak Arı" is "irmakari", "José" is "jose".
function plainLetters(text: string) {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD');
}

// A username made from a name, or from what is typed in the username field:
// Turkish letters and capitals are written the way a username holds them, and
// what it can never hold (spaces, an @, dashes, emoji) is left out rather
// than refused afterwards.
export function handleFrom(text: string) {
  return plainLetters(text)
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 20);
}
