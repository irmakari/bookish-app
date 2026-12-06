import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';

import { Avatar, BackButton, Button, Card, confirm, EmptyState, Icon, PageHeader, Screen, Section, showToast, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { allFinishes } from '@/data/readingLog';
import { BookCover } from '@/features/book/BookCover';
import {
  type Challenge,
  challengeById,
  daysLeft,
  deleteChallenge,
  isChallengeOwner,
  kindLabel,
  leaveChallenge,
  phaseOf,
  pickableBooks,
  pickedIn,
  refreshChallenges,
  standings,
  togglePick,
  unitLabel,
  useChallenges,
} from '@/features/challenges/challengeStore';
import { dayLabel } from '@/features/library/DayPicker';
import { useLibrary } from '@/features/library/libraryStore';
import { tapFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';

async function invite(challenge: Challenge) {
  const link = Linking.createURL('/challenge/join', { queryParams: { code: challenge.inviteCode } });
  const message = `“${challenge.title}” meydan okumasına gel: ${link}\nDavet kodu: ${challenge.inviteCode}`;
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
      await navigator.clipboard.writeText(message);
      showToast('Davet kopyalandı');
      return;
    }
    await Share.share({ message });
  } catch {
    showToast(`Davet kodu: ${challenge.inviteCode}`);
  }
}

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useToday();
  useLibrary();
  const state = useChallenges();
  const challenge = challengeById(id, state);

  // Others' numbers (and who has joined) are read again whenever the page
  // comes into view, and every half minute while it stays open.
  useFocusEffect(
    useCallback(() => {
      refreshChallenges();
      const timer = setInterval(refreshChallenges, 30_000);
      return () => clearInterval(timer);
    }, []),
  );

  if (!challenge) {
    return (
      <Screen>
        <BackButton />
        <EmptyState
          title={state.loaded ? 'Bu meydan okuma bulunamadı' : 'Yükleniyor'}
          body={state.loaded ? 'Bitmiş ya da ayrılmış olabilirsin.' : undefined}
          action={state.loaded ? { label: 'Geri dön', onPress: () => goBack() } : undefined}
        />
      </Screen>
    );
  }

  const unit = unitLabel[challenge.kind];
  const rows = standings(challenge, state);
  const mine = rows.find((row) => row.me)?.value ?? 0;
  const share = Math.min(1, mine / challenge.target);
  const phase = phaseOf(challenge);
  const left = daysLeft(challenge);
  const owner = isChallengeOwner(challenge);
  const note =
    phase === 'upcoming'
      ? `${dayLabel(challenge.startsOn)} günü başlıyor`
      : phase === 'over'
        ? mine >= challenge.target
          ? 'Bitti. Hedefini tutturdun 🎉'
          : 'Bitti'
        : mine >= challenge.target
          ? 'Hedefini tutturdun 🎉 Süre bitene kadar saymaya devam eder.'
          : left === 1
            ? `Son gün. ${(challenge.target - mine).toLocaleString('tr-TR')} ${unit} kaldı`
            : `${left} gün kaldı, ${(challenge.target - mine).toLocaleString('tr-TR')} ${unit} daha`;

  const end = async () => {
    if (owner) {
      if (!(await confirm('Meydan okuma silinsin mi?', 'Herkes için silinir. Bu geri alınamaz.', 'Sil'))) return;
      try {
        await deleteChallenge(challenge.id);
        goBack();
      } catch {
        showToast('Silinemedi. İnternetini kontrol et.');
      }
    } else {
      if (!(await confirm('Meydan okumadan ayrılınsın mı?', 'Kodla yeniden katılabilirsin.', 'Ayrıl'))) return;
      try {
        await leaveChallenge(challenge.id);
        goBack();
      } catch {
        showToast('Ayrılamadın. İnternetini kontrol et.');
      }
    }
  };

  return (
    <Screen scroll contentStyle={styles.content} onRefresh={refreshChallenges}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={kindLabel[challenge.kind]}
        title={challenge.title}
        subtitle={`${dayLabel(challenge.startsOn)} – ${dayLabel(challenge.endsOn)}`}
      />

      <Card style={styles.mine}>
        <Text variant="title">
          {mine.toLocaleString('tr-TR')}{' '}
          <Text variant="heading" color="textSecondary">
            / {challenge.target.toLocaleString('tr-TR')} {unit}
          </Text>
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${share * 100}%` }]} />
        </View>
        <Text variant="small" color="textSecondary">
          {note}
        </Text>
      </Card>

      {challenge.kind === 'picked' ? <Picks challenge={challenge} /> : null}

      {rows.length > 1 ? (
        <Section title="Sıralama" note="yalnızca sayılar görünür">
          <View style={styles.list}>
            {rows.map((row, index) => (
              <View key={row.friend.id} style={styles.member}>
                <Text variant="label" color="textSecondary" style={styles.rank}>
                  {index + 1}
                </Text>
                <Avatar uri={row.friend.avatarUri} name={row.friend.name} size={32} />
                <View style={styles.memberText}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {row.me ? 'Sen' : row.friend.name}
                  </Text>
                  <View style={styles.thinTrack}>
                    <View style={[styles.fill, { width: `${Math.min(1, row.value / challenge.target) * 100}%` }]} />
                  </View>
                </View>
                <Text variant="label">
                  {row.value.toLocaleString('tr-TR')} {unit}
                </Text>
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      {phase !== 'over' ? (
        <Card style={styles.invite}>
          <Text variant="eyebrow" color="textSecondary">
            Davet kodu
          </Text>
          <Text variant="heading" selectable style={styles.code}>
            {challenge.inviteCode}
          </Text>
          <Text variant="small" color="textSecondary" align="center">
            Arkadaşlarını buradan davet et ya da kodu paylaş: Profil › Meydan okumalar › Kodla katıl. Birbirinizin yalnızca sayısını görürsünüz.
          </Text>
          <Button
            label="Arkadaş davet et"
            icon="addFriend"
            onPress={() => router.push({ pathname: '/challenge/invite', params: { id: challenge.id } })}
          />
          <Button variant="secondary" label="Davet linkini paylaş" onPress={() => invite(challenge)} />
        </Card>
      ) : null}

      <Button variant="quiet" label={owner ? 'Meydan okumayı sil' : 'Meydan okumadan ayrıl'} onPress={end} />
    </Screen>
  );
}

// For a 'picked' challenge: the reader's shelf, to tick which books count.
// Only the reader sees what they ticked; others see the number.
function Picks({ challenge }: { challenge: Challenge }) {
  const picked = new Set(pickedIn(challenge.id));
  const counted = new Set(
    allFinishes()
      .filter((finish) => finish.date >= challenge.startsOn && finish.date <= challenge.endsOn)
      .map((finish) => finish.book.id),
  );
  const books = pickableBooks()
    .map((bookId) => bookById(bookId))
    .filter((book) => !!book);

  return (
    <Section title="Hangi kitaplar sayılsın?" note={`${picked.size} seçili`}>
      <Text variant="small" color="textSecondary">
        Rafındaki kitaplardan hangilerinin sayılacağını sen seç. Seçtiklerinden bu tarihler arasında bitirdiklerin sayılır.
      </Text>
      {books.length ? (
        <View style={styles.list}>
          {books.map((book) => {
            const on = picked.has(book.id);
            return (
              <Pressable
                key={book.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  tapFeedback();
                  togglePick(challenge.id, book).catch(() => showToast('Kaydedilemedi. İnternetini kontrol et.'));
                }}
                style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
              >
                <BookCover book={book} width={30} />
                <View style={styles.memberText}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {book.title}
                  </Text>
                  <Text variant="caption" color="textSecondary" numberOfLines={1}>
                    {on && counted.has(book.id) ? 'Sayılıyor: bu tarihlerde bitirdin' : book.author}
                  </Text>
                </View>
                <View style={[styles.check, on && styles.checkOn]}>
                  {on ? <Icon name="check" size={14} color="textOnAccent" strokeWidth={2.5} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Button variant="secondary" label="Rafına kitap ekle" onPress={() => router.push('/add')} />
      )}
    </Section>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  mine: {
    gap: spacing.sm,
  },
  track: {
    height: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    overflow: 'hidden',
  },
  thinTrack: {
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  list: {
    gap: spacing.sm,
  },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rank: {
    width: 16,
    textAlign: 'center',
  },
  memberText: {
    flex: 1,
    gap: 4,
  },
  invite: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  code: {
    letterSpacing: 4,
  },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
}));
