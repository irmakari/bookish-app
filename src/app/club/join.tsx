import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackButton, Button, Card, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { type ClubPreview, joinClub, previewClub } from '@/features/club/clubStore';
import { successFeedback } from '@/lib/haptics';
import { colors, spacing, themed } from '@/theme';

// Opened from an invite link (bookish://club/join?code=…) or from the
// clubs list, where the code is typed in.
export default function JoinClubScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState((params.code ?? '').toUpperCase());
  const clean = code.trim().toUpperCase();
  const [preview, setPreview] = useState<{ code: string; club: ClubPreview | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [joining, setJoining] = useState(false);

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
  const club = shown?.club ?? null;
  const book = club?.bookId ? bookById(club.bookId) : undefined;
  const looking = clean.length === 8 && !shown && !failed;

  const join = async () => {
    if (!club) return;
    if (club.joined) {
      router.replace({ pathname: '/club/[id]', params: { id: club.id } });
      return;
    }
    setJoining(true);
    try {
      const id = await joinClub(clean);
      successFeedback();
      showToast(`${club.name} kulübüne katıldın`);
      router.replace({ pathname: '/club/[id]', params: { id } });
    } catch (error) {
      const message = (error as Error).message;
      showToast(message.includes('full') ? 'Bu kulüp dolu (en çok 30 okur).' : 'Katılamadın. İnternetini kontrol et.');
      setJoining(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow="Kitap kulübü" title="Davet koduyla katıl" />

      <TextField
        label="Davet kodu"
        value={code}
        onChangeText={(value) => setCode(value.replace(/[^0-9a-zA-Z]/g, '').slice(0, 8).toUpperCase())}
        placeholder="8 karakter, ör. 4F7A1C2E"
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!params.code}
      />

      {looking ? <ActivityIndicator color={colors.textSecondary} /> : null}
      {failed ? (
        <Text variant="small" color="textSecondary">
          Kulübe ulaşılamadı. İnternetini kontrol et.
        </Text>
      ) : null}
      {shown && !club ? (
        <Text variant="small" color="textSecondary">
          Bu kodla bir kulüp yok. Kodu bir daha kontrol et.
        </Text>
      ) : null}

      {club ? (
        <Card style={styles.card}>
          <View style={styles.band} />
          <View style={styles.cardBody}>
            <Text variant="heading">{club.name}</Text>
            {club.about ? <Text color="textSecondary">{club.about}</Text> : null}
            <Text variant="small" color="textSecondary">
              {club.members} okur
            </Text>
            {book ? (
              <View style={styles.book}>
                <BookCover book={book} width={44} />
                <View style={styles.bookText}>
                  <Text variant="eyebrow" color="textSecondary">
                    Şu an okunan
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
          <Button label={club.joined ? 'Kulübe git' : 'Kulübe katıl'} onPress={join} loading={joining} />
          {!club.joined && book ? (
            <Text variant="caption" color="textMuted" align="center">
              Kitap rafına “okunuyor” olarak eklenir.
            </Text>
          ) : null}
        </Card>
      ) : null}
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
