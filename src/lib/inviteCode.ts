// An invite code (eight letters and digits, as the database makes them) out
// of whatever the reader typed or pasted: the code itself, with or without
// spaces and dashes, the invite link, or the whole invite message.
export function inviteCodeFrom(text: string): string {
  const fromLink = /[?&]code=([0-9a-z]{8})(?![0-9a-z])/i.exec(text);
  if (fromLink) return fromLink[1].toUpperCase();
  const typed = text.replace(/[^0-9a-z]/gi, '');
  // Longer than a code: a message. Its last eight-letter word that could be
  // a code is the one; the message ends with it.
  if (typed.length > 8) {
    const words = text.match(/(?<![0-9a-zçğıöşü])[0-9a-f]{8}(?![0-9a-zçğıöşü])/gi);
    if (words) return words[words.length - 1].toUpperCase();
  }
  return typed.slice(0, 8).toUpperCase();
}
