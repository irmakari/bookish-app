import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { BackButton, confirm, Icon, type IconName, ListGroup, ListRow, PageHeader, Screen, Sheet, showToast, Text } from '@/components/ui';
import { deleteAccount, signOut } from '@/features/auth/authApi';
import { STYLES } from '@/features/bookplate/bookplate';
import { GoodreadsImport } from '@/features/library/GoodreadsImport';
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
import { colors, radii, spacing, themed, themeLabel, themeNames, themes } from '@/theme';

// Who can see the reader's shelf, and what each choice means.
const visibilityChoices: { value: LibraryVisibility; label: string; detail: string }[] = [
  { value: 'public', label: 'Herkes', detail: 'Bookish’te giriş yapan herkes rafını ve okuduklarını görebilir' },
  { value: 'friends', label: 'Arkadaşlarım', detail: 'Yalnızca karşılıklı takipleştiğin kişiler görebilir' },
  { value: 'private', label: 'Yalnızca ben', detail: 'Rafın kimseye görünmez. Kulüplerde yalnızca kulübün kitabındaki ilerlemen görünür' },
];

export default function SettingsScreen() {
  const profile = useProfile();
  const social = useFeedState();
  const theme = useTheme();
  const [importing, setImporting] = useState(false);
  const [choosingVisibility, setChoosingVisibility] = useState(false);
  const visibility = visibilityChoices.find((choice) => choice.value === profile.libraryVisibility) ?? visibilityChoices[2];
  const bookplateLabel = STYLES.find((style) => style.value === profile.bookplate.style)?.label;
  const [deleting, setDeleting] = useState(false);

  // For good: the account and everything under it. Once gone, the sign-in
  // screen takes over on its own.
  const removeAccount = async () => {
    if (deleting) return;
    const sure = await confirm(
      'Hesabın silinsin mi?',
      'Rafın, notların, alıntıların, defterin, okuma seansların, gönderilerin ve takipleşmelerin kalıcı olarak silinir. Bu geri alınamaz.',
      'Hesabı sil',
    );
    if (!sure) return;
    setDeleting(true);
    const result = await deleteAccount();
    setDeleting(false);
    showToast(result.ok ? 'Hesabın silindi' : result.message);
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
    showToast(
      remindersSupported
        ? 'Bildirim izni kapalı. Telefonun Ayarlar > Bookish bölümünden açabilirsin.'
        : 'Hatırlatmalar telefondaki uygulamada çalışır.',
    );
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
      <PageHeader style={styles.header} title="Ayarlar" />

      <ListGroup title="Hesap">
        <Row icon="profile" label="Profili düzenle" onPress={() => router.push('/settings/profile')} />
        {/* The avatar belongs to the reading room, a prototype only in development builds. */}
        {__DEV__ ? (
          <Row icon="edit" label="Avatarı düzenle" detail="Okuma odası" onPress={() => router.push('/avatar')} />
        ) : null}
        <Row icon="friends" label="Takip ettiklerin" detail={String(social.following.length)} onPress={() => router.push({ pathname: '/people', params: { tab: 'following' } })} />
        <Row icon="lock" label="Rafımı kimler görebilir" detail={visibility.label} onPress={() => setChoosingVisibility(true)} />
        <Row
          icon="block"
          label="Engellediklerin"
          detail={social.blocked.length ? String(social.blocked.length) : undefined}
          onPress={() => router.push('/settings/blocked')}
        />
      </ListGroup>

      <ListGroup title="Okuma">
        <ListRow
          leading="bookmark"
          title="Yıllık hedef"
          subtitle={`${profile.goal} kitap`}
          trailing={
            <View style={styles.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel="Azalt" onPress={() => goal(-1)} style={styles.step}>
                <Icon name="minus" size={16} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Artır" onPress={() => goal(1)} style={styles.step}>
                <Icon name="plus" size={16} />
              </Pressable>
            </View>
          }
        />
        <ListRow
          leading="calendar"
          title="Aylık hedef"
          subtitle={profile.monthlyGoal ? `Ayda ${profile.monthlyGoal} kitap` : 'Yok. İstersen bir sayı koy'}
          trailing={
            <View style={styles.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={profile.monthlyGoal === 1 ? 'Aylık hedefi kaldır' : 'Azalt'}
                disabled={!profile.monthlyGoal}
                onPress={() => monthlyGoal(-1)}
                style={[styles.step, !profile.monthlyGoal && styles.stepOff]}
              >
                <Icon name="minus" size={16} color={profile.monthlyGoal ? 'text' : 'placeholder'} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Artır" onPress={() => monthlyGoal(1)} style={styles.step}>
                <Icon name="plus" size={16} />
              </Pressable>
            </View>
          }
        />
        <Row icon="calendar" label="Okuma takvimi" onPress={() => router.push('/calendar')} />
        <Row icon="star" label="İstatistikler" onPress={() => router.push('/stats')} />
        <Row icon="sparkle" label="Yılın özeti" onPress={() => router.push('/wrapped')} />
        <Row icon="book" label="Tanıtımı tekrar izle" onPress={() => router.push('/onboarding')} />
      </ListGroup>

      <ListGroup title="Görünüm">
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
        <Row icon="book" label="Ex libris etiketi" detail={bookplateLabel} onPress={() => router.push('/settings/bookplate')} />
      </ListGroup>

      {/* The reminders the phone sets itself. */}
      <ListGroup title="Bildirimler">
        <Toggle
          label="Okuma hatırlatıcısı"
          detail="O gün okumadıysan nazik bir dürtme. Mum sönerse ceza yok"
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
            label="Mum sönmesin"
            detail="Her gün değil; yalnızca serin sönmek üzereyken"
            value={reminderKinds.candle}
            onChange={async (value) => {
              if (value && !(await askToRemind())) return;
              setReminderKind('candle', value);
            }}
          />
        )}
        <Toggle
          label="Meydan okumalar"
          detail="Başladığı gün, bitmesine 3 gün kala ve son gün; hedefini tutturduysan sessiz"
          value={reminderKinds.challenges}
          onChange={async (value) => {
            if (value && !(await askToRemind())) return;
            setReminderKind('challenges', value);
          }}
        />
        {profile.notifications.reminders || reminderKinds.candle || reminderKinds.challenges ? (
          <ListRow
            title="Hatırlatma saati"
            subtitle={timeLabel(reminderTime)}
            trailing={
              <View style={styles.stepper}>
                <Pressable accessibilityRole="button" accessibilityLabel="Yarım saat önce" onPress={() => moveReminder(-30)} style={styles.step}>
                  <Icon name="minus" size={16} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Yarım saat sonra" onPress={() => moveReminder(30)} style={styles.step}>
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
        <ListGroup title="Arkadaşlarından">
          <Toggle
            label="Meydan okumalar"
            detail="Seni bir meydan okumaya çağırdıklarında ya da seninkine katıldıklarında"
            value={profile.notifications.friends}
            onChange={(value) => notify('friends', value)}
          />
          <Toggle
            label="Kulüp sohbeti"
            detail="Kulübünde yeni mesaj olunca; birkaç dakikada en çok bir kez"
            value={profile.notifyChat}
            onChange={(value) => updateProfile({ notifyChat: value })}
          />
          <Toggle
            label="Notlar ve post-it’ler"
            detail="Sana post-it bıraktıklarında ya da rafındaki bir kitaba not düştüklerinde"
            value={profile.notifications.notes}
            onChange={(value) => notify('notes', value)}
          />
        </ListGroup>
      ) : null}

      <ListGroup title="Veriler">
        <Row icon="share" label="Goodreads’ten içe aktar" onPress={() => setImporting(true)} />
      </ListGroup>

      <ListGroup title="Bookish">
        <Row icon="book" label="Sürüm" detail={Constants.expoConfig?.version ?? '—'} />
        <Row
          icon="close"
          label="Çıkış yap"
          danger
          onPress={async () => {
            if (await confirm('Çıkış yapılsın mı?', 'Bu cihazdan hesabından çıkış yapılır.', 'Çıkış yap')) {
              const result = await signOut();
              if (!result.ok) showToast(result.message);
            }
          }}
        />
        <Row icon="close" label={deleting ? 'Hesap siliniyor…' : 'Hesabı sil'} danger onPress={deleting ? undefined : removeAccount} />
      </ListGroup>

      <Sheet
        visible={choosingVisibility}
        onClose={() => setChoosingVisibility(false)}
        title="Rafımı kimler görebilir"
        subtitle="Notların bu seçimden ayrı: her not, sen paylaşmadıkça yalnızca sende kalır."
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

      <Sheet visible={importing} onClose={() => setImporting(false)} title="Goodreads’ten içe aktar">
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
    padding: spacing.lg,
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
