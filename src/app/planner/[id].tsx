import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View } from 'react-native';

import {
  BackButton,
  Button,
  confirm,
  EmptyState,
  IconButton,
  PageHeader,
  Screen,
  showToast,
  Text,
} from '@/components/ui';
import { pickCoverPhoto } from '@/features/book/coverCrop';
import { forgetPlannerPost, refreshSocial } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { PlannerFlip, PlannerSpread } from '@/features/planner/PlannerViews';
import { removePlanner, setShared, setSpread, usePlanner } from '@/features/planner/plannerStore';
import { ShareRow } from '@/features/planner/ShareRow';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// How long the shut planner is shown before it opens itself.
const OPEN_AFTER = 700;

// A planner, as a book is on its page: it comes in shut, cover up, then opens
// at its intro page; a tap on the pages shuts it again, one on the cover opens
// it. The owner changes the intro page and chooses whether it is in the feed;
// anyone else who was shown it only looks.
export default function PlannerScreen() {
  const s = t().planner;
  const { id } = useLocalSearchParams<{ id: string }>();
  const planner = usePlanner(id);
  const { userId } = useLibrary();
  const { width: screenWidth } = useWindowDimensions();
  const pageWidth = Math.floor((Math.min(screenWidth, 640) - spacing.screen * 2) / 2);
  // Shutting to show the cover ('shut') or opening again ('open'); null while
  // it simply lies open.
  const [flip, setFlip] = useState<'shut' | 'open' | null>('shut');
  // Only the first shut is already in place; any later one is animated.
  const [startShut, setStartShut] = useState(true);
  const flipDone = useCallback(() => {
    setFlip(null);
    setStartShut(false);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setFlip((now) => (now === 'shut' ? 'open' : now)), OPEN_AFTER);
    return () => clearTimeout(timer);
  }, []);

  if (!planner) {
    return (
      <Screen contentStyle={styles.content}>
        <BackButton />
        <View style={styles.waiting}>
          <ActivityIndicator color={colors.textMuted} />
        </View>
      </Screen>
    );
  }

  const mine = planner.userId === userId;

  const pickSpread = async (camera: boolean) => {
    const photo = await pickCoverPhoto(camera, 'spread');
    if (photo) setSpread(planner.id, photo.uri);
  };

  // The post is written on the server: the feed is read again once it is.
  const share = async (value: boolean) => {
    if (!value) forgetPlannerPost(planner.id);
    showToast(value ? s.shared : s.unshared);
    if ((await setShared(planner.id, value)) && value) refreshSocial();
  };

  const remove = async () => {
    if (!(await confirm(s.removeTitle, s.removeBody, s.remove))) return;
    removePlanner(planner.id);
    forgetPlannerPost(planner.id);
    showToast(s.removed);
    router.back();
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={planner.year ? `${s.eyebrow} · ${planner.year}` : s.eyebrow}
        title={planner.title}
        actions={
          mine ? (
            <IconButton
              plain
              icon="edit"
              label={s.edit}
              onPress={() =>
                router.push({
                  pathname: '/add/planner',
                  params: { editId: planner.id },
                })
              }
            />
          ) : undefined
        }
      />

      {flip ? (
        <PlannerFlip
          planner={planner}
          pageWidth={pageWidth}
          shut={flip === 'shut'}
          startShut={startShut}
          onOpen={() => setFlip('open')}
          onOpened={flipDone}
        />
      ) : (
        <PlannerSpread
          planner={planner}
          pageWidth={pageWidth}
          onAdd={mine && !planner.spreadUri ? () => pickSpread(false) : undefined}
          onShut={() => setFlip('shut')}
        />
      )}

      {mine ? (
        <>
          <View style={styles.group}>
            <Text variant="label" color="textSecondary">
              {planner.spreadUri ? s.changeIntro : s.addIntro}
            </Text>
            <View style={styles.buttons}>
              <Button
                size="sm"
                variant="secondary"
                label={s.takePhoto}
                onPress={() => pickSpread(true)}
                style={styles.button}
              />
              <Button
                size="sm"
                variant="secondary"
                label={s.fromGallery}
                onPress={() => pickSpread(false)}
                style={styles.button}
              />
            </View>
            {planner.spreadUri ? null : (
              <Text variant="caption" color="textMuted">
                {s.introLater}
              </Text>
            )}
          </View>
          <ShareRow value={planner.shared} canShare={!!planner.spreadUri} onChange={share} />
          <Button variant="quiet" label={s.remove} onPress={remove} />
        </>
      ) : planner.spreadUri ? null : (
        <EmptyState title={s.emptyIntro} />
      )}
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
  waiting: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: {
    gap: spacing.sm,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    flex: 1,
  },
}));
