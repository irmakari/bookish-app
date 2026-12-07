import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { BackButton, Button, Chip, Icon, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import type { Planner } from '@/data/planner';
import { pickCoverPhoto } from '@/features/book/coverCrop';
import { PlannerCover, PlannerSpread } from '@/features/planner/PlannerViews';
import { forgetPlannerPost, refreshSocial } from '@/features/feed/feedStore';
import { addPlanner, editPlanner, setShared, setSpread, usePlanner } from '@/features/planner/plannerStore';
import { ShareRow } from '@/features/planner/ShareRow';
import { successFeedback } from '@/lib/haptics';
import { finishFlow, useConfirmLeave } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

type Photo = { uri: string; spine: string };

// From autumn on, the planner being bought is next year's.
function likelyYear(now = new Date()): number {
  return now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
}

// Adding a planner: the photo of its cover, a name, the year it is for and,
// if it is ready, the intro page. Sharing is the reader's choice, off at first.
// With an editId, the same form changes all of it on a planner already added.
export default function AddPlannerScreen() {
  const s = t().planner;
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const editing = usePlanner(editId);
  const { width: screenWidth } = useWindowDimensions();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState<number | null>(editing ? editing.year : likelyYear());
  const [title, setTitle] = useState(editing?.title ?? '');
  // A year from before keeps its chip.
  const years = [...new Set([...(editing?.year ? [editing.year] : []), thisYear, thisYear + 1])].sort();
  const [cover, setCover] = useState<Photo | null>(null);
  const [spread, setSpreadPhoto] = useState<Photo | null>(null);
  const [share, setShare] = useState(editing?.shared ?? false);
  const [tried, setTried] = useState(false);

  const placeholder = s.namePlaceholder(year ?? thisYear);
  const draft: Planner = {
    id: 'draft',
    userId: '',
    title: title.trim() || placeholder,
    year,
    spine: cover?.spine ?? editing?.spine ?? colors.border,
    coverUri: cover?.uri ?? editing?.coverUri,
    spreadUri: spread?.uri ?? editing?.spreadUri,
    shared: share,
    createdAt: '',
  };
  const pageWidth = Math.floor((Math.min(screenWidth, 640) - spacing.screen * 2) / 2);

  const changed = editing
    ? !!cover || !!spread || share !== editing.shared || title.trim() !== editing.title || year !== editing.year
    : !!cover || !!spread || !!title.trim();
  const allowLeave = useConfirmLeave(changed, {
    title: editing ? s.editLeaveTitle : s.leaveTitle,
    message: editing ? s.editLeaveBody : s.leaveBody,
    confirmLabel: s.leave,
  });

  const pickCover = async (camera: boolean) => {
    const photo = await pickCoverPhoto(camera, 'planner');
    if (photo) setCover(photo);
  };

  const pickSpread = async (camera: boolean) => {
    const photo = await pickCoverPhoto(camera, 'spread');
    if (photo) setSpreadPhoto(photo);
  };

  const save = () => {
    if (editing) {
      editPlanner(editing.id, {
        title: draft.title,
        year,
        cover: cover ?? undefined,
      });
      if (spread) setSpread(editing.id, spread.uri);
      // The post is written on the server: the feed is read again once it is.
      if (share !== editing.shared) {
        if (!share) forgetPlannerPost(editing.id);
        setShared(editing.id, share).then((ok) => {
          if (ok && share) refreshSocial();
        });
      }
      showToast(s.edited);
      allowLeave();
      router.back();
      return;
    }
    setTried(true);
    // The cover may be scrolled out of sight: say what is missing.
    if (!cover) {
      showToast(s.coverMissing);
      return;
    }
    const id = addPlanner({ title: draft.title, year, cover });
    if (spread) setSpread(id, spread.uri);
    if (spread && share) {
      setShared(id, true).then((ok) => {
        if (ok) refreshSocial();
      });
    }
    successFeedback();
    showToast(s.added);
    allowLeave();
    finishFlow({ pathname: '/planner/[id]', params: { id } });
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={s.eyebrow} title={editing ? s.editTitle : s.newTitle} />

      <View style={[styles.preview, tried && !cover && styles.previewMissing]}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.fromGallery} onPress={() => pickCover(false)}>
          <PlannerCover planner={draft} width={104} />
          <View style={styles.coverBadge}>
            <Icon name="camera" size={14} color="textOnAccent" />
          </View>
        </Pressable>
        <View style={styles.previewSide}>
          <Text variant="caption" color={tried && !cover ? 'danger' : 'textMuted'}>
            {tried && !cover ? s.coverMissing : s.coverTap}
          </Text>
          <Button size="sm" variant="secondary" label={s.takePhoto} onPress={() => pickCover(true)} />
          <Button size="sm" variant="secondary" label={s.fromGallery} onPress={() => pickCover(false)} />
        </View>
      </View>

      <TextField label={s.name} value={title} onChangeText={setTitle} placeholder={placeholder} maxLength={60} />

      <View style={styles.group}>
        <Text variant="label" color="textSecondary">
          {s.year}
        </Text>
        <View style={styles.chips}>
          {years.map((option) => (
            <Chip key={option} label={String(option)} selected={year === option} onPress={() => setYear(option)} />
          ))}
          <Chip label={s.noYear} selected={year === null} onPress={() => setYear(null)} />
        </View>
      </View>

      <View style={styles.group}>
        <Text variant="label" color="textSecondary">
          {s.intro}
        </Text>
        <Text variant="small" color="textSecondary">
          {s.introBody}
        </Text>
      </View>
      <PlannerSpread
        planner={draft}
        pageWidth={pageWidth}
        onAdd={() => pickSpread(false)}
        onPress={() => pickSpread(false)}
      />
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
      {draft.spreadUri ? null : (
        <Text variant="caption" color="textMuted">
          {s.introLater}
        </Text>
      )}

      <ShareRow value={share} canShare={!!draft.spreadUri} onChange={setShare} />

      <Button label={editing ? s.saveChanges : s.save} onPress={save} />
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
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.highlight,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  previewMissing: {
    borderColor: colors.danger,
  },
  previewSide: {
    flex: 1,
    gap: spacing.sm,
  },
  coverBadge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
