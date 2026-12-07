import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Button, IconButton, Sheet, showToast, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, setStatus, useLibrary } from '@/features/library/libraryStore';
import { isbnInput, sameBook, toIsbn13 } from '@/lib/bookMatch';
import { findByIsbn } from '@/lib/bookSearch';
import { successFeedback } from '@/lib/haptics';
import { finishFlow, goBack } from '@/lib/navigation';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The scanner: the camera reads the ISBN barcode on the back cover, and the
// book is looked up online. The ISBN can be typed in instead.
export function ScanCamera() {
  const library = useLibrary();
  const [permission, requestPermission] = useCameraPermissions();
  const [found, setFound] = useState<Book | null>(null);
  // The book to open once the found sheet has gone: navigating while it is
  // still up leaves iOS with a dark screen. `added` when just shelved.
  const [opening, setOpening] = useState<{ id: string; added: boolean } | null>(null);
  const [typing, setTyping] = useState(false);
  // The ISBN sheet stays on screen a moment after closing; the found sheet
  // waits for it to go, as iOS shows one at a time.
  const [typingUp, setTypingUp] = useState(false);
  if (typing && !typingUp) setTypingUp(true);
  const [looking, setLooking] = useState(false);
  const [isbn, setIsbn] = useState('');
  // The camera reports the same code many times a second; one at a time.
  const busy = useRef(false);
  const sweep = useSharedValue(0);

  useEffect(() => {
    sweep.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [sweep]);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission, requestPermission]);

  const line = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.value * 150 }] }));

  const lookUp = async (code: string) => {
    if (busy.current) return;
    // An older book's 10-digit ISBN is looked up by its 13-digit form.
    const isbn13 = toIsbn13(code);
    if (!isbn13) {
      showToast(t().scan.invalidIsbn);
      return;
    }
    busy.current = true;
    setLooking(true);
    setTyping(false);
    try {
      const book = await findByIsbn(isbn13, { spelling: true });
      if (book) {
        successFeedback();
        setFound(book);
        return;
      }
      showToast(t().scan.notFound);
      // The form keeps the ISBN, so the book added by hand still has it.
      router.replace({ pathname: '/add/manual', params: { isbn: isbn13 } });
    } catch {
      showToast(t().scan.offline);
    } finally {
      setLooking(false);
      // Ready for another code once the result is dealt with.
      setTimeout(() => (busy.current = false), 800);
    }
  };

  // The copy already on the shelf: this very edition, or another one of the
  // same book.
  const owned = found ? (library.entries[found.id] ? found : myBooks().find((mine) => sameBook(mine, found))) : undefined;
  const ready = !!toIsbn13(isbn);
  // Thirteen digits, or ten ending in X, that do not check out.
  const wrong = !ready && (isbn.length === 13 || isbn.endsWith('X'));
  const cameraOn = !!permission?.granted && !found && !opening && !typing;

  return (
    <View style={styles.root}>
      {/* Light on the dark page, whatever the app's theme. */}
      <StatusBar style="light" />
      {cameraOn ? (
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
          onBarcodeScanned={({ data }) => {
            if (!busy.current && /^97[89]/.test(data)) lookUp(data);
          }}
        />
      ) : null}
      <View style={styles.top}>
        <IconButton icon="close" label={t().common.close} onPress={() => goBack()} />
      </View>
      <View style={styles.center}>
        <Text variant="heading" color="textOnAccent" align="center" style={styles.light}>
          {looking ? t().scan.looking : t().scan.aim}
        </Text>
        <View style={styles.frame}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
          {looking ? <ActivityIndicator color="#F1E7DA" style={styles.spinner} /> : <Animated.View style={[styles.line, line]} />}
        </View>
        <Text variant="small" align="center" style={styles.dim}>
          {permission && !permission.granted
            ? t().scan.needsCamera
            : t().scan.tip}
        </Text>
      </View>
      <View style={styles.bottom}>
        {permission && !permission.granted ? (
          <Button
            variant="hero"
            label={t().scan.allowCamera}
            onPress={() => (permission.canAskAgain ? requestPermission() : showToast(t().scan.cameraInSettings))}
          />
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => setTyping(true)} hitSlop={12} style={styles.typeLink}>
          <Text variant="label" align="center" style={styles.light}>
            {t().scan.typeIsbn}
          </Text>
        </Pressable>
      </View>

      <Sheet
        visible={typing}
        onClose={() => setTyping(false)}
        onHidden={() => setTypingUp(false)}
        title={t().scan.isbnTitle}
        subtitle={t().scan.isbnSubtitle}
      >
        <TextField
          value={isbn}
          onChangeText={(text) => setIsbn(isbnInput(text))}
          keyboardType="number-pad"
          placeholder="978…"
          hint={wrong ? t().scan.lastDigit : ready && isbn.length === 10 ? t().scan.isbn10 : `${isbn.length}/13`}
          error={wrong}
          onSubmitEditing={() => ready && lookUp(isbn)}
          autoFocus
        />
        {/* The number pad has no X, which ends some 10-digit ISBNs. */}
        {isbn.length === 9 ? (
          <Pressable accessibilityRole="button" onPress={() => setIsbn(`${isbn}X`)} hitSlop={8} style={styles.xKey}>
            <Text variant="label" color="accent">
              {t().scan.lastIsX}
            </Text>
          </Pressable>
        ) : null}
        <Button label={t().scan.find} disabled={!ready} loading={looking} onPress={() => lookUp(isbn)} />
      </Sheet>

      <Sheet
        visible={!!found && !typingUp}
        onClose={() => setFound(null)}
        onHidden={() => {
          if (!opening) return;
          if (opening.added) showToast(t().book.added);
          finishFlow({ pathname: '/book/[id]', params: { id: opening.id } });
          setOpening(null);
        }}
        title={t().scan.found}
      >
        {found ? (
          <View style={styles.result}>
            <BookCover book={found} width={72} />
            <View style={styles.resultText}>
              <Text variant="bookTitleSmall">{found.title}</Text>
              <Text variant="small" color="textSecondary">
                {found.author} · {t().common.pages(found.pages)}
              </Text>
              {found.publisher ? (
                <Text variant="caption" color="textMuted">
                  {found.publisher}
                  {found.year ? ` · ${found.year}` : ''}
                </Text>
              ) : null}
              {found.isbn ? (
                <Text variant="caption" color="textMuted">
                  ISBN {found.isbn}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}
        {owned ? (
          <Button
            label={t().scan.alreadyOwned}
            onPress={() => {
              setOpening({ id: owned.id, added: false });
              setFound(null);
            }}
          />
        ) : (
          <Button
            label={t().book.addToShelf}
            onPress={() => {
              if (!found) return;
              // Straight onto the shelf to read; its page, opened next, can
              // change that.
              setStatus(found.id, 'tbr');
              setOpening({ id: found.id, added: true });
              setFound(null);
            }}
          />
        )}
        <Button variant="quiet" label={t().scan.scanAnother} onPress={() => setFound(null)} />
      </Sheet>
    </View>
  );
}

const CORNER = 28;

const styles = themed(() => ({
  xKey: {
    alignSelf: 'flex-start',
  },
  camera: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  spinner: {
    marginTop: 70,
  },
  root: {
    flex: 1,
    backgroundColor: '#14100D',
    paddingHorizontal: spacing.screen,
  },
  top: {
    paddingTop: 60,
    alignItems: 'flex-start',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  light: {
    color: '#F1E7DA',
  },
  dim: {
    color: '#B9A089',
    maxWidth: 280,
  },
  frame: {
    width: 280,
    height: 170,
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: '#F1E7DA',
  },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  line: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 10,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#D8B58E',
  },
  bottom: {
    gap: spacing.sm,
    paddingBottom: 48,
  },
  typeLink: {
    paddingVertical: spacing.md,
  },
  result: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'center',
  },
  resultText: {
    flex: 1,
    gap: 4,
  },
}));
