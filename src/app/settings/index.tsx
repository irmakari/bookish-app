import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { BackButton, Button, Chip, confirm, Icon, type IconName, Screen, Sheet, showToast, Text } from '@/components/ui';
import { resetFeed } from '@/features/feed/feedStore';
import { resetPostIts } from '@/features/feed/postitStore';
import { resetLibrary } from '@/features/library/libraryStore';
import { resetDust } from '@/features/shelf/dustStore';
import { resetProfile, updateProfile, useProfile } from '@/features/profile/profileStore';
import { resetShelf } from '@/features/shelf/shelfStore';
import { setTheme, useTheme } from '@/features/theme';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

export default function SettingsScreen() {
  const profile = useProfile();
  const theme = useTheme();
  const [importing, setImporting] = useState(false);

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
        <Row icon="friends" label="Takip ettiklerin" detail={String(profile.following.length)} onPress={() => router.push({ pathname: '/people', params: { tab: 'following' } })} />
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
        <View style={[styles.row, styles.chips]}>
          <Chip label="Kâğıt" icon="sun" selected={theme === 'paper'} onPress={() => setTheme('paper')} />
          <Chip label="Gece okuması" icon="moon" selected={theme === 'night'} onPress={() => setTheme('night')} />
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
        <Row
          icon="close"
          label="Prototip verilerini sıfırla"
          danger
          onPress={async () => {
            if (!(await confirm('Her şey sıfırlansın mı?', 'Raf düzenin, notların, eklediğin kitaplar ve gönderilerin ilk hâline döner.', 'Sıfırla'))) return;
            resetLibrary();
            resetShelf();
            resetFeed();
            resetPostIts();
            resetDust();
            resetProfile();
            showToast('Prototip ilk hâline döndü');
          }}
        />
      </Group>

      <Group title="Bookish">
        <Row icon="book" label="Sürüm" detail="0.1 · prototip" />
        <Row
          icon="close"
          label="Çıkış yap"
          danger
          onPress={async () => {
            if (await confirm('Çıkış yapılsın mı?', 'Hesap sistemi bağlandığında bu cihazdan çıkış yapılır.', 'Çıkış yap')) {
              showToast('Giriş sistemi bağlanınca çalışacak');
            }
          }}
        />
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
