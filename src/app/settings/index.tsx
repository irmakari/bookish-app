import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { BackButton, confirm, Icon, type IconName, ListGroup, ListRow, PageHeader, Screen, Sheet, showToast, Text } from '@/components/ui';
import { deleteAccount, signOut } from '@/features/auth/authApi';
import { STYLES } from '@/features/bookplate/bookplate';
import { GoodreadsImport } from '@/features/library/GoodreadsImport';
import { hasUnsaved, hasUnsentChanges, useUnsaved } from '@/features/library/libraryStore';
import { usePushReady } from '@/features/notifications/push';
import { useFeedState } from '@/features/feed/feedStore';
import { type LibraryVisibility, updateProfile, useProfile } from '@/features/profile/profileStore';
import {
  allowReminders,
  remindersSupported,
  setReminderKind,
  setReminderTime,
  timeLabel,
  useReminderKinds,
  useReminderTime,
} from '@/features/reminders/reminders';
import { setTheme, useTheme } from '@/features/theme';
import { tapFeedback } from '@/lib/haptics';
import { openLegalPage } from '@/lib/legalLinks';
import { colors, radii, spacing, themed, themeLabel, themeNames, themes } from '@/theme';
import { languageName, languages, setLanguage, t, useLanguage } from '@/i18n';

// Who can see the reader's shelf; what each choice means is in the strings.
const visibilityValues: LibraryVisibility[] = ['public', 'friends', 'private'];

export default function SettingsScreen() {
  const profile = useProfile();
  const social = useFeedState();
  const unsaved = useUnsaved();
  const theme = useTheme();
  const language = useLanguage();
  const s = t().settings;
  const visibilityChoices = visibilityValues.map((value) => ({ value, ...s.visibility[value] }));
  const [choosingLanguage, setChoosingLanguage] = useState(false);
  const [importing, setImporting] = useState(false);
  const [choosingVisibility, setChoosingVisibility] = useState(false);
  const visibility = visibilityChoices.find((choice) => choice.value === profile.libraryVisibility) ?? visibilityChoices[2];
  const bookplateLabel = STYLES.find((style) => style.value === profile.bookplate.style)?.label;
  const [deleting, setDeleting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // For good: the account and everything under it. Once gone, the sign-in
  // screen takes over on its own.
  const removeAccount = async () => {
    if (deleting) return;
    const sure = await confirm(s.deleteTitle, s.deleteBody, s.deleteAccount);
    if (!sure) return;
    setDeleting(true);
    const result = await deleteAccount();
    setDeleting(false);
    showToast(result.ok ? s.deleted : result.message);
  };

  const goal = (by: number) => {
    tapFeedback();
    updateProfile({ goal: Math.max(1, Math.min(365, profile.goal + by)) });
  };

  // Below one there is no monthly goal at all; from none, one.
  const monthlyGoal = (by: number) => {
    tapFeedback();
    const next = (profile.monthlyGoal ?? 0) + by;
    updateProfile({ monthlyGoal: next < 1 ? null : Math.min(100, next) });
  };

  // Asks for notifications once; says where to turn them on if refused.
  const askToRemind = async () => {
    if (await allowReminders()) return true;
    showToast(remindersSupported ? s.notificationsOff : s.remindersPhoneOnly);
    return false;
  };

  const notify = (key: keyof typeof profile.notifications, value: boolean) =>
    updateProfile({ notifications: { ...profile.notifications, [key]: value } });

  const reminderTime = useReminderTime();
  const reminderKinds = useReminderKinds();
  const pushReady = usePushReady();
  const moveReminder = (by: number) => {
    tapFeedback();
    setReminderTime(reminderTime + by);
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} title={s.title} />

      <ListGroup plain title={s.account}>
        <Row icon="profile" label={s.editProfile} onPress={() => router.push('/settings/profile')} />
        {/* How the reader looks in their clubs' reading rooms. */}
        <Row icon="edit" label={s.editAvatar} detail={s.readingRoom} onPress={() => router.push('/avatar')} />
        <Row icon="friends" label={s.following} detail={String(social.following.length)} onPress={() => router.push({ pathname: '/people', params: { tab: 'following' } })} />
        <Row icon="lock" label={s.whoSeesShelf} detail={visibility.label} onPress={() => setChoosingVisibility(true)} />
        <Row
          icon="block"
          label={s.blocked}
          detail={social.blocked.length ? String(social.blocked.length) : undefined}
          onPress={() => router.push('/settings/blocked')}
        />
        {/* Only while the server has turned something away. */}
        {unsaved.length ? (
          <Row icon="flag" label={s.unsaved} detail={String(unsaved.length)} onPress={() => router.push('/settings/unsaved')} />
        ) : null}
      </ListGroup>

      <ListGroup plain title={s.reading}>
        <ListRow
          leading="bookmark"
          title={s.yearlyGoal}
          subtitle={t().common.books(profile.goal)}
          trailing={
            <View style={styles.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel={t().common.decrease} onPress={() => goal(-1)} style={styles.step}>
                <Icon name="minus" size={16} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t().common.increase} onPress={() => goal(1)} style={styles.step}>
                <Icon name="plus" size={16} />
              </Pressable>
            </View>
          }
        />
        <ListRow
          leading="calendar"
          title={s.monthlyGoal}
          subtitle={profile.monthlyGoal ? s.perMonth(profile.monthlyGoal) : s.noMonthlyGoal}
          trailing={
            <View style={styles.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={profile.monthlyGoal === 1 ? s.removeMonthlyGoal : t().common.decrease}
                disabled={!profile.monthlyGoal}
                onPress={() => monthlyGoal(-1)}
                style={[styles.step, !profile.monthlyGoal && styles.stepOff]}
              >
                <Icon name="minus" size={16} color={profile.monthlyGoal ? 'text' : 'placeholder'} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t().common.increase} onPress={() => monthlyGoal(1)} style={styles.step}>
                <Icon name="plus" size={16} />
              </Pressable>
            </View>
          }
        />
        <Row icon="calendar" label={s.calendar} onPress={() => router.push('/calendar')} />
        <Row icon="star" label={s.stats} onPress={() => router.push('/stats')} />
        <Row icon="sparkle" label={s.wrapped} onPress={() => router.push('/wrapped')} />
        <Row icon="book" label={s.replayIntro} onPress={() => router.push('/onboarding')} />
      </ListGroup>

      <ListGroup plain title={s.appearance}>
        <View style={styles.themeGrid}>
          {themeNames.map((name) => {
            const selected = theme === name;
            const t = themes[name].colors;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={themeLabel[name]}
                onPress={() => setTheme(name)}
                style={[styles.themeTile, selected && styles.themeTileOn]}
              >
                {/* A tiny shelf in the theme's own colours. */}
                <View style={[styles.themePreview, { backgroundColor: t.background }]}>
                  <View style={[styles.themeCase, { backgroundColor: t.caseBack, borderColor: t.caseFrame }]}>
                    {['#8E2F2A', '#E9C46A', '#4F6D8A', '#5E8C8A'].map((spine, i) => (
                      <View key={spine} style={[styles.themeSpine, { backgroundColor: spine, height: 22 + (i % 2) * 6 }]} />
                    ))}
                  </View>
                  <View style={[styles.themeDot, { backgroundColor: t.accent }]} />
                </View>
                <Text variant="label" color={selected ? 'text' : 'textSecondary'}>
                  {themeLabel[name]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Row icon="book" label={s.bookplate} detail={bookplateLabel} onPress={() => router.push('/settings/bookplate')} />
        <Row icon="comment" label={s.language} detail={languageName[language]} onPress={() => setChoosingLanguage(true)} />
      </ListGroup>

      {/* The reminders the phone sets itself. */}
      <ListGroup plain title={s.notifications}>
        <Toggle
          label={s.readingReminder}
          detail={s.readingReminderDetail}
          value={profile.notifications.reminders}
          onChange={async (value) => {
            if (value && !(await askToRemind())) return;
            notify('reminders', value);
          }}
        />
        {/* The reading reminder already speaks of the candle on the day it
            would go out; without it, the candle can still be kept alone. */}
        {profile.notifications.reminders ? null : (
          <Toggle
            label={s.candle}
            detail={s.candleDetail}
            value={reminderKinds.candle}
            onChange={async (value) => {
              if (value && !(await askToRemind())) return;
              setReminderKind('candle', value);
            }}
          />
        )}
        <Toggle
          label={s.challenges}
          detail={s.challengesDetail}
          value={reminderKinds.challenges}
          onChange={async (value) => {
            if (value && !(await askToRemind())) return;
            setReminderKind('challenges', value);
          }}
        />
        <Toggle
          label={s.clubs}
          detail={s.clubsDetail}
          value={reminderKinds.clubs}
          onChange={async (value) => {
            if (value && !(await askToRemind())) return;
            setReminderKind('clubs', value);
          }}
        />
        {profile.notifications.reminders || reminderKinds.candle || reminderKinds.challenges || reminderKinds.clubs ? (
          <ListRow
            title={s.reminderTime}
            subtitle={timeLabel(reminderTime)}
            trailing={
              <View style={styles.stepper}>
                <Pressable accessibilityRole="button" accessibilityLabel={s.halfHourEarlier} onPress={() => moveReminder(-30)} style={styles.step}>
                  <Icon name="minus" size={16} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={s.halfHourLater} onPress={() => moveReminder(30)} style={styles.step}>
                  <Icon name="plus" size={16} />
                </Pressable>
              </View>
            }
          />
        ) : null}
      </ListGroup>

      {/* What friends do, sent by the server. Only on a phone that can get
          push: elsewhere these switches would change nothing. */}
      {pushReady ? (
        <ListGroup plain title={s.fromFriends}>
          <Toggle
            label={s.challengeInvites}
            detail={s.friendChallengesDetail}
            value={profile.notifications.friends}
            onChange={(value) => notify('friends', value)}
          />
          <Toggle
            label={s.clubChat}
            detail={s.clubChatDetail}
            value={profile.notifyChat}
            onChange={(value) => updateProfile({ notifyChat: value })}
          />
          <Toggle
            label={s.notes}
            detail={s.notesDetail}
            value={profile.notifications.notes}
            onChange={(value) => notify('notes', value)}
          />
        </ListGroup>
      ) : null}

      <ListGroup plain title={s.data}>
        <Row icon="share" label={s.goodreads} onPress={() => setImporting(true)} />
      </ListGroup>

      {/* The website's pages, opened in the browser. */}
      <ListGroup plain title={s.helpAndLegal}>
        <Row icon="comment" label={s.support} onPress={() => openLegalPage('support')} />
        <Row icon="lock" label={s.privacyPolicy} onPress={() => openLegalPage('privacy')} />
        <Row icon="bookmark" label={s.terms} onPress={() => openLegalPage('terms')} />
      </ListGroup>

      <ListGroup plain title="Bookish">
        <Row icon="book" label={s.version} detail={Constants.expoConfig?.version ?? '—'} />
        <Row
          icon="close"
          label={signingOut ? s.signingOut : s.signOut}
          danger
          onPress={
            signingOut
              ? undefined
              : async () => {
                  const body = hasUnsentChanges() ? s.signOutUnsentBody : hasUnsaved() ? s.signOutUnsavedBody : s.signOutBody;
                  if (!(await confirm(s.signOutTitle, body, s.signOut))) return;
                  setSigningOut(true);
                  const result = await signOut();
                  if (!result.ok) {
                    setSigningOut(false);
                    showToast(result.message);
                  }
                }
          }
        />
        <Row icon="close" label={deleting ? s.deletingAccount : s.deleteAccount} danger onPress={deleting ? undefined : removeAccount} />
      </ListGroup>

      <Sheet
        visible={choosingVisibility}
        onClose={() => setChoosingVisibility(false)}
        title={s.whoSeesShelf}
        subtitle={s.visibilityNote}
      >
        <ListGroup>
          {visibilityChoices.map((choice) => (
            <ListRow
              key={choice.value}
              title={choice.label}
              subtitle={choice.detail}
              selected={choice.value === profile.libraryVisibility}
              onPress={() => {
                tapFeedback();
                updateProfile({ libraryVisibility: choice.value });
                setChoosingVisibility(false);
              }}
            />
          ))}
        </ListGroup>
      </Sheet>

      {/* Each language in its own name. Choosing one redraws the app in it. */}
      <Sheet visible={choosingLanguage} onClose={() => setChoosingLanguage(false)} title={s.language} subtitle={s.languageSubtitle}>
        <ListGroup>
          {languages.map((value) => (
            <ListRow
              key={value}
              title={languageName[value]}
              selected={value === language}
              onPress={() => {
                tapFeedback();
                setChoosingLanguage(false);
                setLanguage(value);
              }}
            />
          ))}
        </ListGroup>
      </Sheet>

      <Sheet visible={importing} onClose={() => setImporting(false)} title={s.goodreads}>
        <GoodreadsImport onClose={() => setImporting(false)} />
      </Sheet>
    </Screen>
  );
}

// A settings line: the shared ListRow with an optional value at the right,
// before the chevron.
function Row({
  icon,
  label,
  detail,
  danger = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  danger?: boolean;
  onPress?: () => void;
}) {
  return (
    <ListRow
      leading={icon}
      title={label}
      danger={danger}
      onPress={onPress}
      trailing={
        detail ? (
          <View style={styles.detail}>
            <Text variant="small" color="textSecondary">
              {detail}
            </Text>
            {onPress && !danger ? <Icon name="chevronRight" size={18} color="textMuted" /> : null}
          </View>
        ) : undefined
      }
    />
  );
}

function Toggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <ListRow
      title={label}
      subtitle={detail}
      trailing={
        <Switch
          accessibilityLabel={label}
          accessibilityHint={detail}
          value={value}
          onValueChange={onChange}
          trackColor={{ true: colors.accent, false: colors.border }}
          thumbColor={colors.surface}
          ios_backgroundColor={colors.border}
        />
      }
    />
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  themeTile: {
    width: '47%',
    gap: spacing.sm,
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  themeTileOn: {
    borderColor: colors.accent,
  },
  themePreview: {
    alignSelf: 'stretch',
    height: 72,
    borderRadius: radii.control - 4,
    // The light themes are close to the page itself.
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeCase: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    paddingHorizontal: 8,
    paddingTop: 8,
    borderWidth: 3,
    borderRadius: 4,
  },
  themeSpine: {
    width: 7,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  themeDot: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  stepper: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  step: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOff: {
    opacity: 0.5,
  },
}));
