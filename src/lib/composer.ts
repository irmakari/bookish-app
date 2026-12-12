import { useCallback, useRef, useState } from 'react';
import type { TextInput } from 'react-native';

import { showToast } from '@/components/ui';
import { t } from '@/i18n';
import { hasBlockedWord } from '@/lib/contentFilter';

// State for a message field that empties after each send (club chat, notes, comments).
//
// On iOS with autocorrect on, the keyboard applies its pending correction just after the send ("Nasilsin" comes back
// as "Basilian", "Noluyo" as "N'oluyo"). That arrives as a native change with a newer event count, so the field drops
// the '' we set (it carries the older count) and onChangeText writes the corrected old word back: the field looks full
// and the message can be sent again. Here such a change is ignored, which makes TextInput push '' to the field again
// with the newer count, and the field is cleared through its ref as well.

// How long after a send a change to the still empty field counts as the keyboard's late correction.
const ECHO_MS = 700;
// The same text sent again this soon is the stale field, not the reader.
const REPEAT_MS = 1500;

type Sent = { text: string; at: number };

// Lower case with only letters, digits and single spaces, so "N'oluyo" and "Noluyo" read the same.
const plain = (value: string) =>
  value
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
const lastWord = (value: string) => value.match(/\S+$/)?.[0] ?? '';
const head = (value: string) => value.slice(0, value.length - lastWord(value).length);

// Whether two messages read the same. Text with no letters or digits (emoji, "?", "!!") would read as '' for all of
// it, so such text has to match exactly.
function same(a: string, b: string): boolean {
  const pa = plain(a);
  const pb = plain(b);
  return pa && pb ? pa === pb : a.trim() === b.trim();
}

// The sent text with its last word possibly swapped by autocorrect, which can change any letter of it. Autocorrect
// only swaps words, so both last words must hold a letter: an emoji is the reader starting the next message, and so
// is a single letter.
function isEcho(value: string, sent: string): boolean {
  const clean = value.trim();
  if (clean === sent) return true;
  if (clean.length < 2) return false;
  const hasLetter = (word: string) => /\p{L}/u.test(word);
  return hasLetter(lastWord(clean)) && hasLetter(lastWord(sent)) && same(head(clean), head(sent));
}

export function useComposer() {
  const inputRef = useRef<TextInput>(null);
  const [text, setText] = useState('');
  const current = useRef('');
  const sent = useRef<Sent | null>(null);

  const update = useCallback((value: string) => {
    current.current = value;
    setText(value);
  }, []);

  const onChangeText = useCallback(
    (value: string) => {
      const last = sent.current;
      if (last && !current.current && Date.now() - last.at < ECHO_MS && isEcho(value, last.text)) {
        // Keeping '' here is what clears the field; the ref call is a backstop once TextInput has the newer count.
        setTimeout(() => {
          if (!current.current) inputRef.current?.clear();
        }, 0);
        return;
      }
      update(value);
    },
    [update],
  );

  // The trimmed text to send, or null when there is nothing (new) to send. Empties the field, unless the text holds a
  // word that may not be shared: then it stays for the reader to change, and a toast says why.
  const take = useCallback((): string | null => {
    const clean = current.current.trim();
    if (hasBlockedWord(clean)) {
      showToast(t().common.notAllowed);
      return null;
    }
    const last = sent.current;
    const now = Date.now();
    update('');
    inputRef.current?.clear();
    // Once the keyboard's late change has reached JS, clear again with its event count.
    setTimeout(() => {
      if (!current.current) inputRef.current?.clear();
    }, 120);
    if (!clean) return null;
    if (last && now - last.at < REPEAT_MS && same(clean, last.text)) return null;
    sent.current = { text: clean, at: now };
    return clean;
  }, [update]);

  // Puts text in the field to be changed and sent again, as when editing a comment.
  const fill = useCallback(
    (value: string) => {
      sent.current = null;
      update(value);
    },
    [update],
  );

  // Puts back text the server did not take, so it is not lost, unless the reader has started a new one meanwhile.
  const giveBack = useCallback(
    (value: string) => {
      if (current.current.trim()) return;
      sent.current = null;
      update(value);
    },
    [update],
  );

  return { inputRef, text, onChangeText, take, fill, giveBack };
}
