import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import {
  Avatar,
  BackButton,
  Button,
  Card,
  confirm,
  EmptyState,
  ListGroup,
  ListRow,
  PageHeader,
  Screen,
  SearchField,
  Sheet,
  showToast,
  StatTile,
  Tabs,
  Text,
  TextField,
  useAfterSheet,
} from '@/components/ui';
import {
  type AdminBook,
  type AdminClub,
  type AdminOverview,
  type AdminRecent,
  type AdminUser,
  clearProfile,
  fetchBooks,
  fetchSuspended,
  findBooks,
  fixBook,
  fetchClubs,
  fetchOverview,
  fetchRecent,
  fetchReports,
  resolveReport,
  type AdminReport,
  fetchUsers,
  removeAvatar,
  removeBookCover,
  suspendReader,
  unsuspendReader,
  useIsAdmin,
} from '@/features/admin/adminApi';
import { signOut } from '@/features/auth/authApi';
import { timeAgo } from '@/lib/dates';
import { colors, radii, spacing, themed } from '@/theme';

type Tab = 'overview' | 'reports' | 'users' | 'clubs' | 'recent' | 'books';

const tabs: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Özet' },
  { value: 'reports', label: 'Şikâyetler' },
  { value: 'users', label: 'Kişiler' },
  { value: 'clubs', label: 'Kulüpler' },
  { value: 'recent', label: 'Akış' },
  { value: 'books', label: 'Kitaplar' },
];

const number = (value: number) => value.toLocaleString('tr-TR');
const ago = (iso: string | null) => (iso ? timeAgo(iso) : 'hiç');
const day = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

const postKinds: Record<string, string> = {
  quote: 'alıntı',
  review: 'inceleme',
  update: 'okuma notu',
  started: 'başladı',
  finished: 'bitirdi',
  shelf: 'raf',
};

const reportKinds: Record<AdminReport['kind'], string> = {
  post: 'Gönderi',
  comment: 'Yorum',
  postit: 'Post-it',
  club_message: 'Kulüp mesajı',
  profile: 'Profil',
  club: 'Kulüp',
  club_note: 'Kulüp notu',
};

// What "Kaldır" does to each kind, said before it is done.
const removeNote: Partial<Record<AdminReport['kind'], string>> = {
  profile: 'Ad, tanıtım ve şehir silinir. Kullanıcı adı, fotoğraf ve hesap yerinde kalır.',
  club: 'Kulübün adı “Kulüp” olur, tanıtımı silinir ve açık kulüpler listesinden çıkar. Üyeler ve sohbet kalır.',
};

// Asks, suspends and says how it went. True when it was done.
async function suspend(readerId: string, who: string, reason: string): Promise<boolean> {
  const asked =
    'Gönderi, yorum, mesaj, not ve post-it paylaşamaz, kimseyi takip edemez, kulübe katılamaz; yazdıkları başkalarına görünmez. Giriş yapabilir ve kendi rafını görür. Sonra geri alınabilir.';
  if (!(await confirm(`${who} askıya alınsın mı?`, asked, 'Askıya al'))) return false;
  try {
    const done = await suspendReader(readerId, reason);
    showToast(done ? 'Askıya alındı' : 'Askıya alınamadı (yönetici hesabı ya da hesap yok)');
    return done;
  } catch (failure) {
    showToast((failure as Error).message);
    return false;
  }
}

const reportReasons: Record<string, string> = {
  spam: 'spam',
  harassment: 'taciz',
  inappropriate: 'uygunsuz',
  other: 'diğer',
};

// Loads what one tab shows, again on pull-down or when `key` changes.
function useLoad<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string } | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let current = true;
    load()
      .then((data) => current && setState({ key, data }))
      .catch((error: Error) => current && setState({ key, error: error.message }));
    return () => {
      current = false;
    };
    // `load` is made anew each render; `key` says when it asks for something else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, round]);

  const reload = useCallback(async () => {
    setRound((n) => n + 1);
  }, []);

  const fresh = state?.key === key ? state : null;
  return { data: fresh?.data, error: fresh?.error, loading: !fresh, reload };
}

// The admin's view over the whole app: who is here, the clubs, what is being
// written and which books are shelved, and the moderation tools (reports,
// suspending accounts, clearing profiles, fixing book titles). Admin accounts
// open here instead of on the tabs; anyone else who finds the address sees
// nothing, as the database answers them with nothing.
export default function AdminScreen() {
  const admin = useIsAdmin();
  const [tab, setTab] = useState<Tab>('overview');
  const [reloader, setReloader] = useState<(() => Promise<void>) | null>(null);

  const leave = async () => {
    if (await confirm('Çıkış yapılsın mı?', 'Yönetim hesabından çıkış yapılır.', 'Çıkış yap')) {
      const result = await signOut();
      if (!result.ok) showToast(result.message);
    }
  };

  if (admin === undefined) {
    return (
      <Screen>
        <BackButton />
        <ActivityIndicator color={colors.textSecondary} />
      </Screen>
    );
  }

  if (!admin) {
    return (
      <Screen>
        <BackButton />
        <EmptyState title="Bu sayfa yöneticiler için." />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content} onRefresh={reloader ?? undefined}>
      {/* This is the admin account's home, so there is usually nothing behind it. */}
      {router.canGoBack() ? <BackButton /> : null}
      <PageHeader style={styles.header} eyebrow="Bookish" title="Yönetim" />
      <Tabs options={tabs} value={tab} onChange={setTab} />
      {tab === 'overview' ? <Overview onReload={setReloader} /> : null}
      {tab === 'reports' ? <Reports onReload={setReloader} /> : null}
      {tab === 'users' ? <Users onReload={setReloader} /> : null}
      {tab === 'clubs' ? <Clubs onReload={setReloader} /> : null}
      {tab === 'recent' ? <Recent onReload={setReloader} /> : null}
      {tab === 'books' ? <Books onReload={setReloader} /> : null}
      <ListGroup>
        <ListRow leading="close" title="Çıkış yap" danger onPress={leave} />
      </ListGroup>
    </Screen>
  );
}

type TabProps = { onReload: (reload: () => () => Promise<void>) => void };

// Hands the open tab's reload to the page's pull-down.
function useReloadOnPull(onReload: TabProps['onReload'], reload: () => Promise<void>) {
  useEffect(() => {
    onReload(() => reload);
  }, [onReload, reload]);
}

function Status({ loading, error, empty }: { loading: boolean; error?: string; empty?: string | false }) {
  if (loading) return <ActivityIndicator color={colors.textSecondary} />;
  if (error) return <EmptyState title="Yüklenemedi." body={error} />;
  if (empty) return <EmptyState title={empty} />;
  return null;
}

// Asks, takes the photo away and says how it went. True when it was taken.
async function takePhoto(title: string, message: string, remove: () => Promise<boolean>): Promise<boolean> {
  if (!(await confirm(title, message, 'Kaldır'))) return false;
  try {
    const done = await remove();
    showToast(done ? 'Fotoğraf kaldırıldı' : 'Kaldırılacak fotoğraf yok');
    return done;
  } catch (failure) {
    showToast((failure as Error).message);
    return false;
  }
}

function Overview({ onReload }: TabProps) {
  const { data, error, loading, reload } = useLoad<AdminOverview | null>(fetchOverview, 'overview');
  useReloadOnPull(onReload, reload);
  if (loading || error || !data) return <Status loading={loading} error={error} empty={!data && 'Veri yok.'} />;

  return (
    <View style={styles.tiles}>
      <View style={styles.tileRow}>
        <StatTile value={number(data.users)} label="okur" note={`bu hafta ${number(data.newThisWeek)} yeni`} />
        <StatTile value={number(data.clubs)} label="kulüp" />
      </View>
      <View style={styles.tileRow}>
        <StatTile value={number(data.activeDay)} label="son 24 saatte aktif" />
        <StatTile value={number(data.activeWeek)} label="son 7 günde aktif" />
      </View>
      <View style={styles.tileRow}>
        <StatTile value={number(data.signedInWeek)} label="bu hafta giriş yaptı" />
        <StatTile value={number(data.unconfirmed)} label="e-postası onaysız" />
      </View>
      <View style={styles.tileRow}>
        <StatTile value={number(data.postsWeek)} label="bu hafta gönderi" />
        <StatTile value={number(data.commentsWeek)} label="bu hafta yorum" />
      </View>
      <Text variant="caption" color="textMuted">
        Aktif: uygulamayı açan. Giriş: şifreyle yeniden oturum açan. Oturum haftalarca açık kaldığı için ikisi farklıdır.
      </Text>
    </View>
  );
}

function Users({ onReload }: TabProps) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  // Asks the server once typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, error, loading, reload } = useLoad<AdminUser[]>(() => fetchUsers(query), `users:${query}`);
  const suspended = useLoad<Map<string, string>>(fetchSuspended, 'suspended');
  const reloadSuspended = suspended.reload;
  const reloadAll = useCallback(async () => {
    await Promise.all([reload(), reloadSuspended()]);
  }, [reload, reloadSuspended]);
  useReloadOnPull(onReload, reloadAll);
  // The reader whose moderation choices are open. Kept while the sheet slides
  // away, so its title and rows do not empty under the reader's eyes.
  const [acting, setActing] = useState<AdminUser | null>(null);
  const [choosing, setChoosing] = useState(false);
  const choose = (user: AdminUser) => {
    setActing(user);
    setChoosing(true);
  };
  const { after, run } = useAfterSheet();
  const actingWho = acting ? acting.name || (acting.handle ? `@${acting.handle}` : 'Bu okur') : '';
  const actingSuspended = acting ? suspended.data?.has(acting.id) : false;

  // Closes the sheet, then does `action` once it is out of sight (a confirm
  // cannot open over a sheet on iOS).
  const pick = (action: () => Promise<boolean>) => {
    after(async () => {
      if (await action()) await reloadAll();
    });
    setChoosing(false);
  };

  const clear = async (user: AdminUser, who: string, handleToo: boolean) => {
    const asked = handleToo
      ? 'Ad, tanıtım, şehir ve kullanıcı adı silinir; okur yeni bir kullanıcı adı seçer. Fotoğraf ve hesap yerinde kalır.'
      : 'Ad, tanıtım ve şehir silinir. Kullanıcı adı, fotoğraf ve hesap yerinde kalır.';
    if (!(await confirm(`${who} profil yazıları temizlensin mi?`, asked, 'Temizle'))) return false;
    try {
      const done = await clearProfile(user.id, handleToo);
      showToast(done ? 'Temizlendi' : 'Yapılamadı');
      return done;
    } catch (failure) {
      showToast((failure as Error).message);
      return false;
    }
  };

  const lift = async (user: AdminUser, who: string) => {
    if (!(await confirm(`${who} için askı kalksın mı?`, 'Yeniden paylaşabilir; yazdıkları yeniden görünür.', 'Askıyı kaldır', false))) return false;
    try {
      const done = await unsuspendReader(user.id);
      showToast(done ? 'Askı kaldırıldı' : 'Yapılamadı');
      return done;
    } catch (failure) {
      showToast((failure as Error).message);
      return false;
    }
  };

  return (
    <View style={styles.list}>
      <Sheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        onHidden={run}
        title={actingWho}
        subtitle={acting && actingSuspended ? `Askıda: ${suspended.data?.get(acting.id) || 'neden yazılmamış'}` : undefined}
      >
        {acting ? (
          <ListGroup>
            <ListRow
              title="Profili aç"
              onPress={() => {
                const id = acting.id;
                pick(async () => {
                  router.push({ pathname: '/friend/[id]', params: { id } });
                  return false;
                });
              }}
            />
            {acting.admin ? null : actingSuspended ? (
              <ListRow title="Askıyı kaldır" chevron={false} onPress={() => pick(() => lift(acting, actingWho))} />
            ) : (
              <ListRow title="Askıya al" chevron={false} onPress={() => pick(() => suspend(acting.id, actingWho, 'yönetici'))} />
            )}
            {acting.avatarUri ? (
              <ListRow
                title="Profil fotoğrafını kaldır"
                chevron={false}
                onPress={() => {
                  const id = acting.id;
                  const asked = 'Dosya silinir, hesap ve diğer her şey yerinde kalır.';
                  pick(() => takePhoto(`${actingWho} için profil fotoğrafı kaldırılsın mı?`, asked, () => removeAvatar(id)));
                }}
              />
            ) : null}
            <ListRow title="Ad, tanıtım ve şehri temizle" chevron={false} onPress={() => pick(() => clear(acting, actingWho, false))} />
            <ListRow title="Kullanıcı adını da temizle" chevron={false} onPress={() => pick(() => clear(acting, actingWho, true))} />
          </ListGroup>
        ) : null}
      </Sheet>
      <SearchField value={search} onChangeText={setSearch} placeholder="Ad ya da kullanıcı adı" autoCapitalize="none" autoCorrect={false} />
      {loading || error || !data?.length ? (
        <Status loading={loading} error={error} empty={!data?.length && (query ? 'Kimse bulunamadı.' : 'Henüz okur yok.')} />
      ) : (
        <>
          <Text variant="caption" color="textMuted">
            {data.length === 300 ? 'İlk 300 kişi' : `${number(data.length)} kişi`} · en son görülen en üstte
          </Text>
          <Text variant="caption" color="textMuted">
            Askıya almak, profil fotoğrafını kaldırmak ya da profil yazılarını temizlemek için kişiye dokun.
          </Text>
          <ListGroup>
            {data.map((user) => (
              <ListRow
                key={user.id}
                // A button inside the row's button breaks on the web, so the
                // photo is removed from the reader's sheet.
                leading={<Avatar uri={user.avatarUri ?? null} name={user.name || user.handle} size={40} />}
                title={`${user.name || 'Adsız'}${user.admin ? ' · yönetici' : ''}${suspended.data?.has(user.id) ? ' · askıda' : ''}`}
                subtitle={[
                  [user.handle ? `@${user.handle}` : 'kullanıcı adı yok', `${user.books} kitap`, `${user.posts} gönderi`, `${user.clubs} kulüp`].join(' · '),
                  [
                    `Katıldı ${day(user.signedUpAt)}`,
                    `görüldü ${ago(user.lastSeenAt)}`,
                    `giriş ${ago(user.lastSignInAt)}`,
                    user.confirmed ? null : 'e-posta onaysız',
                  ]
                    .filter(Boolean)
                    .join(' · '),
                ].join('\n')}
                subtitleLines={6}
                onPress={() => choose(user)}
              />
            ))}
          </ListGroup>
        </>
      )}
    </View>
  );
}

function Clubs({ onReload }: TabProps) {
  const { data, error, loading, reload } = useLoad<AdminClub[]>(fetchClubs, 'clubs');
  useReloadOnPull(onReload, reload);
  if (loading || error || !data?.length) return <Status loading={loading} error={error} empty={!data?.length && 'Henüz kulüp yok.'} />;

  return (
    <View style={styles.list}>
      <Text variant="caption" color="textMuted">
        Sohbet ve notların içeriği üyelere özel; burada yalnızca sayıları var.
      </Text>
      <ListGroup>
        {data.map((club) => (
          <ListRow
            key={club.id}
            leading={<View style={[styles.swatch, { backgroundColor: club.color }]} />}
            title={club.name}
            subtitleLines={6}
            subtitle={[
              [`${club.members} üye`, club.bookTitle ?? 'kitap seçilmemiş', `${club.messages} mesaj`, `${club.notes} not`].join(' · '),
              [`Kurucu ${club.ownerName || '—'}`, `açıldı ${day(club.createdAt)}`, `son hareket ${ago(club.lastActivity)}`].join(' · '),
            ].join('\n')}
          />
        ))}
      </ListGroup>
    </View>
  );
}

// What readers reported, oldest first: the reported words as they were when
// reported, who wrote them, why. Removing deletes the item; a profile report
// keeps the account, but its photo can be taken away (which closes it too).
function Reports({ onReload }: TabProps) {
  const { data, error, loading, reload } = useLoad<AdminReport[]>(fetchReports, 'reports');
  useReloadOnPull(onReload, reload);
  if (loading || error || !data?.length) return <Status loading={loading} error={error} empty={!data?.length && 'Açık şikâyet yok.'} />;

  const act = async (report: AdminReport, action: 'remove' | 'dismiss') => {
    const asked =
      action === 'remove'
        ? await confirm('İçerik kaldırılsın mı?', removeNote[report.kind] ?? (report.excerpt || '(yazısız)'), 'Kaldır')
        : await confirm('Şikâyet kapatılsın mı?', 'İçerik yerinde kalır.', 'Kapat', false);
    if (!asked) return;
    try {
      const done = await resolveReport(report.id, action);
      showToast(done ? (action === 'remove' ? 'Kaldırıldı' : 'Kapatıldı') : 'Yapılamadı');
    } catch (failure) {
      showToast((failure as Error).message);
    }
    await reload();
  };

  const takeAvatar = async (report: AdminReport) => {
    const asked = 'Dosya silinir, hesap yerinde kalır. Bu profile gelen şikâyetler kapanır.';
    if (!(await takePhoto('Profil fotoğrafı kaldırılsın mı?', asked, () => removeAvatar(report.targetId)))) return;
    try {
      await resolveReport(report.id, 'remove');
    } catch (failure) {
      showToast((failure as Error).message);
    }
    await reload();
  };

  // One row per reported item, with how many reports it has.
  const seen = new Set<string>();
  const items = data.filter((report) => {
    const key = `${report.kind}:${report.targetId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return (
    <View style={styles.list}>
      {items.map((report) => {
        const who = report.reportedName || (report.reportedHandle ? `@${report.reportedHandle}` : 'Adsız');
        return (
          <Card key={report.id} style={styles.report}>
            <Text variant="eyebrow" color="textSecondary">
              {reportKinds[report.kind]} · {reportReasons[report.reason] ?? report.reason}
              {report.count > 1 ? ` · ${report.count} şikâyet` : ''}
            </Text>
            {report.kind === 'profile' ? (
              <View style={styles.reportWho}>
                <Avatar uri={report.reportedAvatarUri} name={who} size={56} />
                <Text variant="bodyStrong">{who}</Text>
              </View>
            ) : (
              <Text variant="bodyStrong">{who}</Text>
            )}
            <Text>{report.excerpt || '(yazısız)'}</Text>
            {report.details ? (
              <Text variant="small" color="textSecondary">
                Not: {report.details}
              </Text>
            ) : null}
            <Text variant="caption" color="textMuted">
              {report.reporterHandle ? `@${report.reporterHandle}` : 'Bir okur'} · {timeAgo(report.createdAt)}
            </Text>
            <View style={styles.reportActions}>
              <Button
                size="sm"
                variant="danger"
                label={report.kind === 'profile' ? 'Yazıları temizle' : 'Kaldır'}
                onPress={() => act(report, 'remove')}
              />
              {report.kind === 'profile' && report.reportedAvatarUri ? (
                <Button size="sm" variant="danger" label="Fotoğrafı kaldır" onPress={() => takeAvatar(report)} />
              ) : null}
              <Button size="sm" variant="secondary" label="Kapat" onPress={() => act(report, 'dismiss')} />
            </View>
            {report.reportedId ? (
              <Button
                size="sm"
                variant="quiet"
                label="Yazanı askıya al"
                onPress={async () => {
                  const reportedId = report.reportedId;
                  if (reportedId && (await suspend(reportedId, who, reportReasons[report.reason] ?? report.reason))) await reload();
                }}
              />
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

function Recent({ onReload }: TabProps) {
  const { data, error, loading, reload } = useLoad<AdminRecent[]>(fetchRecent, 'recent');
  useReloadOnPull(onReload, reload);
  if (loading || error || !data?.length) return <Status loading={loading} error={error} empty={!data?.length && 'Henüz gönderi yok.'} />;

  return (
    <ListGroup>
      {data.map((item) => {
        const who = item.name || (item.handle ? `@${item.handle}` : 'Adsız');
        const what = item.kind === 'comment' ? 'yorum yaptı' : (postKinds[item.postKind] ?? 'gönderi');
        return (
          <ListRow
            key={`${item.kind}:${item.id}`}
            leading={item.kind === 'comment' ? 'feed' : 'diary'}
            title={`${who} · ${what}`}
            subtitleLines={5}
            subtitle={[item.body || '(yazısız)', [item.bookTitle, timeAgo(item.createdAt)].filter(Boolean).join(' · ')].join('\n')}
            onPress={() => router.push({ pathname: '/post/[id]', params: { id: item.postId } })}
          />
        );
      })}
    </ListGroup>
  );
}

type BookList = 'top' | 'hand' | 'search';

function Books({ onReload }: TabProps) {
  const [list, setList] = useState<BookList>('top');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const handAdded = list === 'hand';

  // Asks the server once typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, error, loading, reload } = useLoad<AdminBook[]>(
    () => (list === 'search' ? (query.length >= 2 ? findBooks(query) : Promise.resolve([])) : fetchBooks(handAdded)),
    list === 'search' ? `books:search:${query}` : `books:${list}`,
  );
  useReloadOnPull(onReload, reload);

  // The book whose title and author are being put right.
  const [fixing, setFixing] = useState<AdminBook | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [saving, setSaving] = useState(false);
  const { after, run } = useAfterSheet();
  const openFix = (book: AdminBook) => {
    setTitle(book.title);
    setAuthor(book.author);
    setFixing(book);
  };
  const saveFix = async () => {
    if (!fixing || !title.trim()) return;
    setSaving(true);
    try {
      const done = await fixBook(fixing.id, title, author);
      showToast(done ? 'Düzeltildi' : 'Yapılamadı');
      if (done) {
        setFixing(null);
        await reload();
      }
    } catch (failure) {
      showToast((failure as Error).message);
    }
    setSaving(false);
  };

  return (
    <View style={styles.list}>
      <Sheet
        visible={!!fixing}
        onClose={() => setFixing(null)}
        onHidden={run}
        title="Kitabı düzelt"
        subtitle="Kitap rafta olduğu her yerde kalır; yalnızca adı ve yazarı değişir."
      >
        <View style={styles.list}>
          <TextField label="Ad" value={title} onChangeText={setTitle} maxLength={200} />
          <TextField label="Yazar" value={author} onChangeText={setAuthor} maxLength={120} />
          <Button label="Kaydet" disabled={!title.trim()} loading={saving} onPress={saveFix} />
          {fixing?.coverPath ? (
            // A button inside the row's button breaks on the web, so the
            // cover is removed from here. The question waits for the sheet
            // to go (a confirm cannot open over a sheet on iOS).
            <Button
              variant="danger"
              label="Kapağı kaldır"
              onPress={() => {
                const book = fixing;
                after(async () => {
                  const asked = 'Fotoğraf silinir, kitap katalogda ve raflarda kalır.';
                  if (await takePhoto(`“${book.title}” kapağı kaldırılsın mı?`, asked, () => removeBookCover(book.id))) await reload();
                });
                setFixing(null);
              }}
            />
          ) : null}
        </View>
      </Sheet>
      <Tabs
        options={[
          { value: 'top' as const, label: 'En çok eklenen' },
          { value: 'hand' as const, label: 'Elle eklenen' },
          { value: 'search' as const, label: 'Ara' },
        ]}
        value={list}
        onChange={setList}
      />
      {list === 'search' ? (
        <SearchField value={search} onChangeText={setSearch} placeholder="Ad, yazar ya da kitap kimliği" autoCapitalize="none" autoCorrect={false} />
      ) : null}
      {loading || error || !data?.length ? (
        <Status
          loading={loading}
          error={error}
          empty={!data?.length && (list === 'search' ? (query.length >= 2 ? 'Kitap bulunamadı.' : 'En az iki harf yaz.') : 'Kitap yok.')}
        />
      ) : (
        <>
          <Text variant="caption" color="textMuted">
            Uygunsuz bir adı ya da yazarı düzeltmek, ya da elle eklenen bir kapağı kaldırmak için kitaba dokun.
          </Text>
          <ListGroup>
            {data.map((book, index) => (
              <ListRow
                key={book.id}
                leading={
                  list !== 'top' ? (
                    book.coverUri ? (
                      <Image source={{ uri: book.coverUri }} style={styles.cover} contentFit="cover" />
                    ) : (
                      'book'
                    )
                  ) : (
                    <Text variant="bodyStrong" color="textMuted" style={styles.rank}>
                      {index + 1}
                    </Text>
                  )
                }
                title={book.title}
                subtitleLines={3}
                subtitle={
                  list !== 'top'
                    ? [book.author || 'yazar yok', `${book.readers} okur`, `ekleyen ${book.addedBy ?? '—'}`, day(book.createdAt)].join(' · ')
                    : [book.author || 'yazar yok', `${book.readers} rafta`, `${book.reading} okuyor`].join(' · ')
                }
                onPress={() => openFix(book)}
              />
            ))}
          </ListGroup>
        </>
      )}
    </View>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  header: {
    marginTop: -spacing.md,
  },
  tiles: {
    gap: spacing.sm,
  },
  tileRow: {
    flexDirection: 'row' as const,
    gap: spacing.sm,
  },
  list: {
    gap: spacing.md,
  },
  report: {
    gap: spacing.xs,
  },
  reportWho: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.md,
  },
  reportActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: radii.frame,
  },
  cover: {
    width: 32,
    height: 46,
    borderRadius: radii.frame,
  },
  rank: {
    width: 24,
    textAlign: 'center' as const,
  },
}));
