import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { BackButton, Button, confirm, Icon, type IconName, Screen, Sheet, showToast, Text } from '@/components/ui';
import { deleteAccount, signOut } from '@/features/auth/authApi';
import { useFeedState } from '@/features/feed/feedStore';
import { updateProfile, useProfile } from '@/features/profile/profileStore';
import { setTheme, useTheme } from '@/features/theme';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed, themeLabel, themeNames, themes } from '@/theme';

export default function SettingsScreen() {
  const profile = useProfile();
  const social = useFeedState();
  const theme = useTheme();
  const [importing, setImporting] = useState(false);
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

  const notify = (key: keyof typeof profile.notifications, value: boolean) =>
    updateProfile({ notifications: { ...profile.notifications, [key]: value } });

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <Text variant="title" style={styles.title}>
        Ayarlar
      </Text>

      <Group title="Hesap">
        <Row icon="profile" label="Profili düzenle" onPress={() => router.push('/settings/profile')} />
        <Row icon="friends" label="Takip ettiklerin" detail={String(social.following.length)} onPress={() => router.push({ pathname: '/people', params: { tab: 'following' } })} />
      </Group>

      <Group title="Okuma">
        <View style={styles.row}>
          <Icon name="bookmark" size={20} />
          <View style={styles.rowText}>
            <Text variant="bodyStrong">Yıllık hedef</Text>
            <Text variant="small" color="textSecondary">
              {profile.goal} kitap
            </Text>
          </View>
          <View style={styles.stepper}>
            <Pressable accessibilityRole="button" accessibilityLabel="Azalt" onPress={() => goal(-1)} style={styles.step}>
              <Icon name="minus" size={16} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Artır" onPress={() => goal(1)} style={styles.step}>
              <Icon name="plus" size={16} />
            </Pressable>
          </View>
        </View>
        <Row icon="calendar" label="Okuma takvimi" onPress={() => router.push('/calendar')} />
        <Row icon="sparkle" label="Yılın özeti" onPress={() => router.push('/wrapped')} />
      </Group>

      <Group title="Görünüm">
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
      </Group>

      <Group title="Bildirimler">
        <Toggle
          label="Sayfa notları"
          detail="Bir arkadaşının notu açıldığında"
          value={profile.notifications.notes}
          onChange={(value) => notify('notes', value)}
        />
        <Toggle
          label="Arkadaş etkinliği"
          detail="Post-it, yorum ve birlikte okuma istekleri"
          value={profile.notifications.friends}
          onChange={(value) => notify('friends', value)}
        />
        <Toggle
          label="Okuma hatırlatıcısı"
          detail="Akşamları nazik bir dürtme. Mum sönerse ceza yok"
          value={profile.notifications.reminders}
          onChange={(value) => notify('reminders', value)}
        />
      </Group>

      <Group title="Veriler">
        <Row icon="share" label="Goodreads’ten içe aktar" onPress={() => setImporting(true)} />
      </Group>

      <Group title="Bookish">
        <Row icon="book" label="Sürüm" detail="0.1 · prototip" />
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
      </Group>

      <Sheet visible={importing} onClose={() => setImporting(false)} title="Goodreads’ten içe aktar">
        <Text color="textSecondary">
          Goodreads’te Hesabım → İçe/Dışa Aktar’dan kütüphaneni CSV olarak indir, sonra buradan seç. Kitapların, puanların
          ve rafların Bookish rafına dizilir.
        </Text>
        <Button
          label="CSV dosyası seç"
          onPress={() => {
            setImporting(false);
            showToast('İçe aktarma hesap sistemiyle birlikte gelecek');
          }}
        />
      </Sheet>
    </Screen>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text variant="eyebrow" color="textSecondary">
        {title}
      </Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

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
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Icon name={icon} size={20} color={danger ? 'danger' : 'text'} />
      <Text variant="bodyStrong" color={danger ? 'danger' : 'text'} style={styles.rowText}>
        {label}
      </Text>
      {detail ? (
        <Text variant="small" color="textSecondary">
          {detail}
        </Text>
      ) : null}
      {onPress && !danger ? <Icon name="chevronRight" size={18} color="textMuted" /> : null}
    </Pressable>
  );
}

function Toggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="small" color="textSecondary">
          {detail}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.border}
      />
    </View>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  title: {
    marginTop: -spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
  card: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    minHeight: 56,
  },
  chips: {
    gap: spacing.sm,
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
  rowText: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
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
}));
