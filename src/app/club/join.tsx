import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackButton, Button, Card, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { type ClubPreview, joinClub, joinOpenClub, previewClub, useClubs } from '@/features/club/clubStore';
import { SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { suspendedOr } from '@/features/safety/suspension';
import { successFeedback } from '@/lib/haptics';
import { track } from '@/lib/track';
import { inviteCodeFrom } from '@/lib/inviteCode';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Opened from an invite link (bookish://club/join?code=…), from the clubs
// list, where the code is typed in, or from an open club there (?open=<id>),
// which needs no code.
export default function JoinClubScreen() {
  const params = useLocalSearchParams<{ code?: string; open?: string }>();
  const state = useClubs();
  const listed = params.open ? state.openClubs.find((c) => c.id === params.open) : undefined;
  const [code, setCode] = useState(inviteCodeFrom(params.code ?? ''));
  const clean = code.trim().toUpperCase();
  const [preview, setPreview] = useState<{ code: string; club: ClubPreview | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [joining, setJoining] = useState(false);
  // An open club's name or about, reported before joining.
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);

  // Looks the club up once a whole code is there.
  useEffect(() => {
    if (clean.length !== 8) return;
    let current = true;
    previewClub(clean)
      .then((club) => {
        if (!current) return;
        setPreview({ code: clean, club });
        setFailed(false);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [clean]);

  const shown = preview?.code === clean ? preview : null;
  const openClub: ClubPreview | null = listed
    ? { id: listed.id, name: listed.name, about: listed.about, color: '', bookId: listed.bookId, members: listed.members, joined: false, seats: listed.seats }
    : null;
  const club = params.open ? openClub : (shown?.club ?? null);
  const book = club?.bookId ? bookById(club.bookId) : undefined;
  const looking = clean.length === 8 && !shown && !failed;
  const full = !!club && !club.joined && club.members >= club.seats;

  const join = async () => {
    if (!club) return;
    if (club.joined) {
      router.replace({ pathname: '/club/[id]', params: { id: club.id } });
      return;
    }
    setJoining(true);
    try {
      const id = params.open ? await joinOpenClub(club.id) : await joinClub(clean);
      successFeedback();
      showToast(t().club.joined(club.name));
      router.replace({ pathname: '/club/[id]', params: { id } });
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('Too many clubs joined')) track('club_limit', { per: 'join' });
      showToast(
        message.includes('Too many clubs joined')
          ? t().club.tooManyJoined
          : message.includes('full')
            ? t().club.full
            : message.includes('No open club')
              ? t().club.noLongerOpen
              : suspendedOr({ message }, t().club.joinFailed),
      );
      setJoining(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={params.open ? t().club.openClub : t().club.eyebrow}
        title={params.open ? t().club.joinClub : t().clubs.join}
      />

      {params.open && !club ? (
        <Text variant="small" color="textSecondary">
          {t().club.noLongerOpen}
        </Text>
      ) : null}

      {params.open ? null : (
      <TextField
        label={t().club.code}
        value={code}
        onChangeText={(value) => {
          setCode(inviteCodeFrom(value));
          setFailed(false);
        }}
        placeholder={t().club.codePlaceholder}
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!params.code}
      />
      )}

      {looking ? <ActivityIndicator color={colors.textSecondary} /> : null}
      {failed ? (
        <Text variant="small" color="textSecondary">
          {t().club.unreachable}
        </Text>
      ) : null}
      {shown && !club ? (
        <Text variant="small" color="textSecondary">
          {t().club.noSuchClub}
        </Text>
      ) : null}

      {club ? (
        <Card style={styles.card}>
          <View style={styles.band} />
          <View style={styles.cardBody}>
            <Text variant="heading">{club.name}</Text>
            {club.about ? <Text color="textSecondary">{club.about}</Text> : null}
            <Text variant="small" color="textSecondary">
              {t().clubs.readersOf(club.members, club.seats)}
            </Text>
            {book ? (
              <View style={styles.book}>
                <BookCover book={book} width={44} />
                <View style={styles.bookText}>
                  <Text variant="eyebrow" color="textSecondary">
                    {t().club.nowReading}
                  </Text>
                  <Text variant="bookTitleSmall" numberOfLines={2}>
                    {book.title}
                  </Text>
                  <Text variant="small" color="textSecondary" numberOfLines={1}>
                    {book.author}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
          <Button
            label={club.joined ? t().club.goToClub : full ? t().club.isFull : t().club.joinClub}
            onPress={join}
            loading={joining}
            disabled={full}
          />
          {full ? (
            <Text variant="caption" color="textMuted" align="center">
              {t().club.full}
            </Text>
          ) : !club.joined && book ? (
            <Text variant="caption" color="textMuted" align="center">
              {t().club.addsToShelf}
            </Text>
          ) : null}
        </Card>
      ) : null}
      {params.open && club && !club.joined ? (
        <Button variant="quiet" label={t().safety.reportClub} onPress={() => setReporting({ kind: 'club', id: club.id })} />
      ) : null}
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  header: {
    marginTop: -spacing.md,
  },
  card: {
    // Room for the club's colour band along the top.
    gap: spacing.lg,
    paddingTop: spacing.xl - 4 + 8,
  },
  band: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: colors.accent,
  },
  cardBody: {
    gap: spacing.sm,
  },
  book: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  bookText: {
    flex: 1,
    gap: 1,
  },
}));
