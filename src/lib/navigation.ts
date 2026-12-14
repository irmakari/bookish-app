import { type Href, router, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useCallback, useRef } from 'react';

import { confirm } from '@/components/ui/confirm';

// Back to the screen before, or, when a screen was opened on its own (from
// a link or a notification) and there is none, to a sensible place instead.
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

// Ends a multi-step flow (adding a book, picking a book for a quote) on the
// screen it led to: the steps in between are dropped, so going back from
// there returns to where the flow was started, not into the middle of it.
export function finishFlow(href: Href) {
  if (router.canDismiss()) router.dismissAll();
  router.push(href);
}

// Shows one of the tabs (the shelf, the feed) from a page opened on top of
// them: the pages on top are closed first. Going to a tab without closing
// them lays a second set of tabs over the page, and going back from there
// lands on screens the reader thought they had left.
export function goToTab(href: Href) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate(href);
}

type LeaveQuestion = { title: string; message: string; confirmLabel: string };

// Asks before leaving a screen with unsaved work, however the reader leaves:
// the back button, the iOS edge swipe or Android's back. Returns `allowLeave`,
// to call just before leaving on purpose (after saving), which skips the question.
export function useConfirmLeave(dirty: boolean, question: LeaveQuestion) {
  const navigation = useNavigation();
  const allowed = useRef(false);

  usePreventRemove(dirty, ({ data }) => {
    if (allowed.current) {
      navigation.dispatch(data.action);
      return;
    }
    confirm(question.title, question.message, question.confirmLabel).then((leave) => {
      if (leave) navigation.dispatch(data.action);
    });
  });

  return useCallback(() => {
    allowed.current = true;
  }, []);
}
