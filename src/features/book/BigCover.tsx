import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Book } from '@/data/books';
import { fillFoundCover } from '@/features/library/libraryStore';

import { BookCover } from './BookCover';

// Narrower than this and a cover looks soft at the size shown here.
const SHARP_WIDTH = 400;

const fromGoogle = (uri: string) => uri.includes('books.google');

// Google's thumbnails are 128 px wide and Open Library's "M" covers about
// 180; both will hand over a larger one from the same address.
export function largerCover(uri: string, width = 480): string {
  if (fromGoogle(uri)) return uri.includes('fife=') ? uri : `${uri}&fife=w${width}`;
  if (uri.includes('covers.openlibrary.org')) return uri.replace(/-[SM]\.jpg/, '-L.jpg');
  return uri;
}

// Open Library's cover for this edition; the address answers 404 when it has none.
const byIsbn = (isbn: string) => `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;

// A book's front cover at a size where the picture has to be sharp. Starts
// from the cover the book came with and, when that turns out to be a small
// scan (or there is none), looks for the same edition's cover on Open
// Library. The reader's own photo of their copy is never swapped. Shown at
// the picture's own proportions, so nothing is cut off.
export function BigCover({ book, height }: { book: Book; height: number }) {
  const own = book.coverUri ? largerCover(book.coverUri) : undefined;
  const other = book.isbn && (!own || fromGoogle(own)) ? byIsbn(book.isbn) : undefined;
  const [better, setBetter] = useState<string | null>(null);
  const [probing, setProbing] = useState(!own && !!other);
  const [ownWidth, setOwnWidth] = useState(0);
  const [ratio, setRatio] = useState(1.5);
  const uri = better ?? own;

  const measure = (width: number, pictureHeight: number) => {
    if (width > 0 && pictureHeight > 0) setRatio(Math.min(1.7, Math.max(1.25, pictureHeight / width)));
  };

  // Asked for out of sight, so the cover on screen only changes for a better one.
  const probe =
    probing && other ? (
      <Image
        source={{ uri: other }}
        style={styles.probe}
        onLoad={(event) => {
          setProbing(false);
          if (event.source.width <= ownWidth) return;
          measure(event.source.width, event.source.height);
          setBetter(other);
          // The book had no cover at all: keep this one for everyone.
          if (!own) fillFoundCover(book.id);
        }}
        onError={() => setProbing(false)}
      />
    ) : null;

  if (!uri) {
    return (
      <View>
        <BookCover book={book} width={Math.round(height / 1.5)} />
        {probe}
      </View>
    );
  }

  return (
    <View style={[styles.cover, { height, width: Math.round(height / ratio), backgroundColor: book.spine }]}>
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={150}
        onLoad={(event) => {
          if (uri !== own) return;
          measure(event.source.width, event.source.height);
          setOwnWidth(event.source.width);
          if (other && event.source.width < SHARP_WIDTH) setProbing(true);
        }}
      />
      {probe}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    overflow: 'hidden',
  },
  probe: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});
