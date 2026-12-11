import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import {
  BackButton,
  Button,
  Card,
  CardHeader,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  PageHeader,
  Screen,
  Section,
  StatTile,
  Tabs,
  Text,
  TextField,
  TopBar,
} from '@/components/ui';
import { colors, type ColorName, radii, spacing, themed, type TextVariant, typography } from '@/theme';

// Every piece of the UI kit on one page, in the current theme. Not linked
// from the app: open it with bookish://styleguide. When a screen looks off,
// compare it with what is here.
const variants = Object.keys(typography) as TextVariant[];
const roles = Object.keys(colors) as ColorName[];

// A developer page: in a release build the link goes to the shelf instead.
export default function StyleGuideScreen() {
  return __DEV__ ? <StyleGuide /> : <Redirect href="/" />;
}

function StyleGuide() {
  const [side, setSide] = useState<'a' | 'b'>('a');
  const [tab, setTab] = useState('all');
  const [chip, setChip] = useState('read');
  const [toggle, setToggle] = useState(true);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Bookish"
        title="Stil rehberi"
        subtitle="Uygulamadaki bütün parçalar, şu anki temayla."
        actions={<IconButton plain icon="sparkle" label="Örnek eylem" onPress={() => {}} />}
      />

      <Section title="Renkler" note={`${roles.length} rol`}>
        <View style={styles.swatches}>
          {roles.map((role) => (
            <View key={role} style={styles.swatch}>
              <View style={[styles.chipColor, { backgroundColor: colors[role] }]} />
              <Text variant="caption" color="textSecondary" numberOfLines={1}>
                {role}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Yazı" note={`${variants.length} stil`}>
        {variants.map((variant) => (
          <View key={variant} style={styles.typeRow}>
            <Text variant="caption" color="textMuted">
              {variant} · {typography[variant].fontSize}
            </Text>
            <Text variant={variant} numberOfLines={1}>
              Okumak güzel şey
            </Text>
          </View>
        ))}
      </Section>

      <Section title="Sayfa başlığı">
        <Card>
          <PageHeader
            tabs={[
              { label: 'Akış', selected: side === 'a', onPress: () => setSide('a') },
              { label: 'Keşfet', selected: side === 'b', onPress: () => setSide('b') },
            ]}
            actions={<IconButton plain icon="plus" label="Ekle" onPress={() => {}} />}
          >
            <Tabs
              options={[
                { value: 'all', label: 'Tümü' },
                { value: 'following', label: 'Takip' },
                { value: 'mine', label: 'Benim' },
              ]}
              value={tab}
              onChange={setTab}
            />
          </PageHeader>
        </Card>
        <Card>
          <TopBar title="Gönderi paylaş" subtitle="TopBar" right={<IconButton plain icon="check" label="Bitti" onPress={() => {}} />} />
        </Card>
      </Section>

      <Section title="Seçim" action={{ label: 'Bir eylem', onPress: () => {} }}>
        <View style={styles.wrap}>
          {['reading', 'read', 'dnf'].map((value) => (
            <Chip key={value} label={value} selected={chip === value} onPress={() => setChip(value)} />
          ))}
          <Chip accent icon="star" label="accent" selected={false} onPress={() => {}} />
        </View>
      </Section>

      <Section title="Butonlar">
        <Button label="Birincil" onPress={() => {}} />
        <Button variant="secondary" label="İkincil" onPress={() => {}} />
        <Button variant="quiet" label="Sessiz" onPress={() => {}} />
        <View style={styles.wrap}>
          <IconButton plain icon="edit" label="Düzenle" onPress={() => {}} />
          <IconButton plain icon="share" label="Paylaş" onPress={() => {}} />
          <IconButton icon="close" label="Kapat" onPress={() => {}} />
        </View>
      </Section>

      <Section title="Kartlar">
        <Card onPress={() => {}}>
          <CardHeader kicker="Okuma takvimi" title="Aralık" trailing={<Icon name="chevronRight" size={18} color="textMuted" />} />
          <Text variant="small" color="textSecondary">
            Basılabilir kart, CardHeader ile.
          </Text>
        </Card>
        <View style={styles.tiles}>
          <StatTile value="12" label="kitap bitirdin" />
          <StatTile value="3.480" label="sayfa" note="geçen yıldan +400" />
        </View>
      </Section>

      <Section title="Listeler">
        <ListGroup title="Hesap">
          <ListRow leading="profile" title="Profili düzenle" onPress={() => {}} />
          <ListRow
            leading="moon"
            title="Gece modu"
            subtitle="Bir satır açıklama"
            trailing={<Switch value={toggle} onValueChange={setToggle} trackColor={{ true: colors.accent, false: colors.border }} />}
          />
          <ListRow leading="close" title="Çıkış yap" danger onPress={() => {}} />
        </ListGroup>
        <ListRow bare leading="bookmark" title="Sayfada bir satır" subtitle="bare: kartın dışında" onPress={() => {}} />
      </Section>

      <Section title="Alanlar">
        <TextField label="Ad" placeholder="Adın" hint="Bir ipucu" />
      </Section>

      <Section title="Boş durum">
        <EmptyState title="Burada şimdilik bir şey yok" body="Okurlar paylaştıkça burada görünecek." action={{ label: 'Gönderi paylaş', onPress: () => {} }} />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xxl,
  },
  header: {
    marginTop: -spacing.md,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  swatch: {
    width: 72,
    gap: spacing.xs,
  },
  chipColor: {
    height: 40,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeRow: {
    gap: 2,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tiles: {
    flexDirection: 'row',
    gap: spacing.md,
  },
}));
