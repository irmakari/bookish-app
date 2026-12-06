import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { BackButton, Button, Chip, PageHeader, Screen, showToast, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { Ornament } from '@/features/bookplate/BookplateLabel';
import { type Bookplate, NAMES, ORNAMENTS, STYLES } from '@/features/bookplate/bookplate';
import { TitlePage } from '@/features/book/OpenBookSpread';
import { useLibrary } from '@/features/library/libraryStore';
import { updateProfile, useProfile } from '@/features/profile/profileStore';
import { tapFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The ex libris editor: the reader's label on the inside of a book's cover,
// changing as they choose a style, what it says and an ornament. The same
// label is drawn inside the cover of every book on their shelf, for them and
// for friends who look at their books.
export default function BookplateScreen() {
  const profile = useProfile();
  const library = useLibrary();
  const { width: screenWidth } = useWindowDimensions();
  const [draft, setDraft] = useState<Bookplate>(profile.bookplate);

  // Shown in a book the reader is reading, or any book on their shelf.
  const ids = Object.keys(library.entries);
  const sampleId = ids.find((id) => library.entries[id]?.status === 'reading') ?? ids[0] ?? 'kurk-mantolu-madonna';
  const book = bookById(sampleId) ?? bookById('kurk-mantolu-madonna');
  const pageWidth = Math.min(170, Math.round(screenWidth * 0.44));

  const set = (change: Partial<Bookplate>) => {
    tapFeedback();
    setDraft((current) => ({ ...current, ...change }));
  };
  const changed =
    draft.style !== profile.bookplate.style ||
    draft.name !== profile.bookplate.name ||
    draft.ornament !== profile.bookplate.ornament;

  return (
    <Screen padded={false} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <BackButton />
        <PageHeader title="Ex libris" subtitle={t().bookplate.subtitle} />
        {book ? (
          <View style={styles.stage}>
            <TitlePage book={book} width={pageWidth} preview={draft} />
          </View>
        ) : null}

        <View style={styles.row}>
          <Text variant="label" color="textSecondary">
            {t().bookplate.style}
          </Text>
          <View style={styles.chips}>
            {STYLES.map((option) => (
              <Chip key={option.value} label={option.label} selected={draft.style === option.value} onPress={() => set({ style: option.value })} />
            ))}
          </View>
        </View>

        <View style={styles.row}>
          <Text variant="label" color="textSecondary">
            {t().bookplate.onLabel}
          </Text>
          <View style={styles.chips}>
            {NAMES.map((option) => (
              <Chip
                key={option.value}
                label={option.value === 'handle' && profile.handle ? `@${profile.handle}` : option.label}
                selected={draft.name === option.value}
                onPress={() => set({ name: option.value })}
              />
            ))}
          </View>
          {draft.name === 'handle' && !profile.handle ? (
            <Text variant="caption" color="textMuted">
              {t().bookplate.noHandle}
            </Text>
          ) : null}
        </View>

        <View style={styles.row}>
          <Text variant="label" color="textSecondary">
            {t().bookplate.ornament}
          </Text>
          <View style={styles.ornaments}>
            {ORNAMENTS.map((option) => {
              const selected = draft.ornament === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected }}
                  onPress={() => set({ ornament: option.value })}
                  style={({ pressed }) => [styles.ornament, selected && styles.ornamentSelected, pressed && styles.pressed]}
                >
                  {option.value === 'none' ? (
                    <Text variant="caption" color="textSecondary">
                      {t().common.none}
                    </Text>
                  ) : (
                    <Ornament kind={option.value} size={24} color={colors.text} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t().common.save}
          disabled={!changed}
          onPress={() => {
            updateProfile({ bookplate: draft });
            showToast(t().bookplate.saved);
            goBack('/settings');
          }}
        />
      </View>
    </Screen>
  );
}

const ORNAMENT = 52;

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xl,
  },
  stage: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  row: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  ornaments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  ornament: {
    width: ORNAMENT,
    height: ORNAMENT,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ornamentSelected: {
    borderColor: colors.text,
    borderWidth: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  footer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
  },
}));
