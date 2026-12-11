import { Redirect, router } from 'expo-router';
import { View } from 'react-native';

import { BackButton, Button, ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { showcaseOn } from '@/features/showcase/showcase';
import { SHOWCASE_CHALLENGE, SHOWCASE_CLUB } from '@/features/showcase/showcaseData';
import { startShowcase, stopShowcase } from '@/features/showcase/showcaseSwitch';
import { spacing, themed } from '@/theme';

// The showcase for App Store screenshots (features/showcase). Development
// builds only, and not linked from the app: open it with bookish://vitrin.
const pages: [string, string][] = [
  ['Raf', '/'],
  ['Ayın tablosu', '/painting'],
  ['Kulüp', `/club/${SHOWCASE_CLUB}`],
  ['Okuma odası', `/club/${SHOWCASE_CLUB}/room`],
  ['Kulüp sohbeti', `/club/${SHOWCASE_CLUB}/chat`],
  ['Kulüpler', '/clubs'],
  ['Günlük: Küçük Prens', '/journal/kucuk-prens'],
  ['İstatistik', '/stats'],
  ['Yıl özeti', '/wrapped'],
  ['Meydan okuma', `/challenge/${SHOWCASE_CHALLENGE}`],
];

export default function ShowcaseScreen() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const on = showcaseOn();

  // In a release build the link goes to the shelf instead.
  if (!__DEV__) return <Redirect href="/" />;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Geliştirme"
        title="Vitrin"
        subtitle="Ekran görüntüleri için uydurma ama dolu veri. Açıkken sunucuya hiçbir şey gitmez."
      />
      <View style={styles.status}>
        <Text variant="body">{on ? 'Vitrin açık.' : 'Vitrin kapalı.'}</Text>
        <Text variant="caption" color="textSecondary">
          Açınca kendi verinin kopyası kenara alınır; kapatınca geri gelir. Uygulama ikisinde de yeniden başlar.
        </Text>
      </View>
      {userId ? (
        <Button
          label={on ? 'Vitrini kapat' : 'Vitrini aç'}
          variant={on ? 'quiet' : undefined}
          onPress={() => (on ? stopShowcase(userId) : startShowcase(userId))}
        />
      ) : null}
      {on && userId ? <Button variant="quiet" label="Veriyi tazele" onPress={() => startShowcase(userId)} /> : null}
      {on ? (
        <ListGroup>
          {pages.map(([label, href]) => (
            <ListRow key={href} title={label} onPress={() => router.push(href as never)} />
          ))}
        </ListGroup>
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  status: {
    gap: spacing.xs,
  },
}));
