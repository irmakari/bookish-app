import { router } from 'expo-router';
import { View } from 'react-native';

import { ListGroup, ListRow, Section } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { daysLeft, phaseOf } from '@/features/challenges/challengeStore';
import { t } from '@/i18n';
import { spacing, themed } from '@/theme';

import type { Shared, SharedBook } from './sharedWith';

// The "Ortak" part of another reader's page: the clubs the reader is in
// with them, the running challenges, then the books on both shelves with
// where each of the two is with them; each under its own title, and only
// when there is one. The page shows the part only when there is something
// in it.
export function SharedPart({ together, books }: { together: Shared[]; books: SharedBook[] }) {
  const words = t().visit;
  const clubs = together.filter((item) => item.kind === 'club');
  const challenges = together.filter((item) => item.kind === 'challenge');
  return (
    <View style={styles.root}>
      {clubs.length ? (
        <Section title={words.sharedClubs}>
          <ListGroup>
            {clubs.map((item) => (
              <TogetherRow key={item.club.id} item={item} />
            ))}
          </ListGroup>
        </Section>
      ) : null}
      {challenges.length ? (
        <Section title={words.sharedChallenges}>
          <ListGroup>
            {challenges.map((item) => (
              <TogetherRow key={item.challenge.id} item={item} />
            ))}
          </ListGroup>
        </Section>
      ) : null}
      {books.length ? (
        <Section title={words.sharedBooks} note={words.sharedBooksCount(books.length)} style={styles.books}>
          {books.map((shared) => (
            <BookRow key={shared.bookId} shared={shared} />
          ))}
        </Section>
      ) : null}
    </View>
  );
}

function TogetherRow({ item }: { item: Shared }) {
  if (item.kind === 'club') {
    const { club } = item;
    const book = club.current ? bookById(club.current.bookId) : undefined;
    return (
      <ListRow
        leading="club"
        title={club.name}
        subtitle={book ? `${book.title} · ${book.author}` : t().clubs.noBook}
        subtitleLines={1}
        onPress={() => router.push({ pathname: '/club/[id]', params: { id: club.id } })}
      />
    );
  }
  const { challenge } = item;
  const left = daysLeft(challenge);
  const note =
    phaseOf(challenge) === 'upcoming'
      ? t().challenge.notStarted
      : left === 1
        ? t().challenge.lastDay
        : t().challenge.daysLeft(left);
  return (
    <ListRow
      leading="trophy"
      title={challenge.title}
      subtitle={note}
      subtitleLines={1}
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
    />
  );
}

function BookRow({ shared }: { shared: SharedBook }) {
  const book = bookById(shared.bookId);
  if (!book) return null;
  const words = t().visit;
  const where =
    shared.mine === shared.theirs
      ? words.bothStatus[shared.mine]
      : `${words.yourStatus[shared.mine]} · ${words.theirStatus[shared.theirs]}`;
  return (
    <ListRow
      bare
      leading={<BookCover book={book} width={40} />}
      title={book.title}
      subtitle={where}
      subtitleLines={1}
      accessibilityLabel={`${book.title}, ${book.author}. ${where}`}
      onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
    />
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.xl,
  },
  books: {
    // The rows bring their own vertical padding.
    gap: 0,
  },
}));
