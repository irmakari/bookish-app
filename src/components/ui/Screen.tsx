import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  RefreshControl,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
// Gesture handler's own scroll view, so a hold-and-drag inside it (rearranging
// the shelf) can take over from scrolling.
import { ScrollView } from 'react-native-gesture-handler';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useRoute } from 'expo-router';

import { colors, contentColumn, spacing, themed } from '@/theme';

// Where each open page was scrolled to, by its place in the navigation. A new
// theme or language redraws every screen from scratch (the root keys the
// tree on them); the page then comes back where the reader left it rather
// than at its top. A page that is really closed forgets its place.
const scrolledTo = new Map<string, { y: number; owner: object }>();

function useKeptScroll(scrollRef: RefObject<ScrollView | null>) {
  const place = useRoute().key;
  const [me] = useState(() => ({}));
  // Read as the page first draws: the page being drawn again finds the
  // place its earlier self left.
  const [startAt] = useState(() => scrolledTo.get(place)?.y ?? 0);
  const restored = useRef(startAt === 0);

  useEffect(() => {
    const kept = scrolledTo.get(place);
    if (kept) kept.owner = me;
    return () => {
      // Drawn again at once on a redraw, which takes the place over first;
      // closed, nobody does.
      setTimeout(() => {
        if (scrolledTo.get(place)?.owner === me) scrolledTo.delete(place);
      }, 0);
    };
  }, [place, me]);

  const keep = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrolledTo.set(place, { y: event.nativeEvent.contentOffset.y, owner: me });
  };
  // Once the page is tall enough to be there again.
  const onContentSizeChange = (_width: number, height: number) => {
    if (restored.current || height < startAt) return;
    restored.current = true;
    scrollRef.current?.scrollTo({ y: startAt, animated: false });
  };
  return { keep, onContentSizeChange };
}

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  // Screens that manage their own gutters (forms with a pinned footer) opt out.
  padded?: boolean;
  // Tab screens sit above the tab bar, which handles the bottom inset itself.
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  // Makes a scrolling screen reload when it is pulled down.
  onRefresh?: () => Promise<unknown>;
  // Holds a scrolling screen still, as while dragging something on it.
  scrollEnabled?: boolean;
  // For gestures on the page that the scroll should wait for.
  scrollRef?: RefObject<ScrollView | null>;
  // Children (by index) that stay pinned to the top while the page scrolls.
  stickyHeaderIndices?: number[];
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
};

export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top'],
  contentStyle,
  onRefresh,
  scrollEnabled = true,
  scrollRef,
  stickyHeaderIndices,
  onScroll,
}: ScreenProps) {
  const padding = padded && styles.padded;
  const [refreshing, setRefreshing] = useState(false);
  const ownRef = useRef<ScrollView | null>(null);
  const ref = scrollRef ?? ownRef;
  const kept = useKeptScroll(ref);

  const refresh = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {scroll ? (
        <ScrollView
          ref={ref}
          contentContainerStyle={[contentColumn, padding, styles.scrollContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
          // The keyboard never covers the field being typed in: the page
          // gains room under it and scrolls the field into view. Dragging the
          // page down pulls the keyboard away with the finger.
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          scrollEnabled={scrollEnabled}
          stickyHeaderIndices={stickyHeaderIndices}
          onScroll={onScroll}
          scrollEventThrottle={onScroll ? 16 : undefined}
          onScrollEndDrag={kept.keep}
          onMomentumScrollEnd={kept.keep}
          onContentSizeChange={kept.onContentSizeChange}
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.textMuted} />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[contentColumn, padding, styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  padded: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
  },
  fill: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxxl,
  },
}));
