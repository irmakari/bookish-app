import { type ReactNode, type RefObject, useState } from 'react';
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

import { colors, contentColumn, spacing, themed } from '@/theme';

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
          ref={scrollRef}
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
