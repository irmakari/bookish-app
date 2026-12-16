import { requireOptionalNativeModule } from 'expo';
import { useEffect } from 'react';

import { bookById } from '@/data/books';

import { clubById, useClubs } from './clubStore';
import { useRoomState } from './roomStore';
import { t } from '@/i18n';

// The reading room on the lock screen and in the Dynamic Island (iOS Live
// Activity) while the reader sits in a room. The time read ticks there on
// its own; the app only starts it, tells it about breaks and company, and
// ends it. Builds without the native module (modules/reading-activity)
// leave it out, so this is safe to ship by OTA ahead of them.

type State = { startedAt: number; pausedAt: number | null; pausedSeconds: number; company: number };

// The book on the activity's shelf: its spine carries the time read.
type Book = { title: string; author: string; spine: string; ink: string };

type Native = {
  isSupported(): boolean;
  current(): string | null;
  start(clubId: string, clubName: string, book: Book, state: State): Promise<void>;
  update(state: State): Promise<void>;
  end(): Promise<void>;
};

const native = requireOptionalNativeModule<Native>('ReadingActivity');

const quietly = (promise: Promise<void>) =>
  promise.catch((error: Error) => console.info('Live Activity', error.message));

// signedIn is null while the sign-in is still being read from the phone.
export function useReadingActivity(signedIn: boolean | null) {
  const room = useRoomState();
  const clubs = useClubs();
  const mine = room.mine;
  const company = mine ? (room.rooms[mine.clubId] ?? []).filter((s) => s.userId !== mine.userId).length : 0;
  const club = mine ? clubById(mine.clubId, clubs) : undefined;
  const book = mine?.bookId ? bookById(mine.bookId) : undefined;
  const shelfBook: Book = {
    title: book?.title ?? '',
    author: book?.author ?? '',
    spine: book?.spine ?? '',
    ink: book?.ink ?? '',
  };
  const clubName = club?.name ?? t().club.room;

  const sitting = mine?.id ?? null;
  const clubId = mine?.clubId ?? null;
  const startedAt = mine?.startedAt ?? 0;
  const pausedAt = mine?.pausedAt ?? null;
  const pausedSeconds = mine?.pausedSeconds ?? 0;

  // Sitting down and getting up. Before the server has said whether the
  // reader sits anywhere, a running activity is left alone.
  const known = room.known;
  useEffect(() => {
    if (!native || !known) return;
    if (!sitting || !clubId) {
      quietly(native.end());
      return;
    }
    if (!native.isSupported() || native.current() === clubId) return;
    quietly(native.start(clubId, clubName, shelfBook, { startedAt, pausedAt, pausedSeconds, company }));
    // Only a new sitting starts one; the rest is an update, below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, sitting, clubId]);

  // Signed out, whether by the reader, by deleting the account or because
  // the sign-in ran out: the room was theirs, so the activity goes too. The
  // room itself then reads as not known, which on its own ends nothing.
  useEffect(() => {
    if (native && signedIn === false) quietly(native.end());
  }, [signedIn]);

  // Breaks and company.
  useEffect(() => {
    if (!native || !sitting) return;
    quietly(native.update({ startedAt, pausedAt, pausedSeconds, company }));
  }, [sitting, startedAt, pausedAt, pausedSeconds, company]);
}
