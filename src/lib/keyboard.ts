import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

// Whether the on-screen keyboard is up. iOS says so as it starts moving, so
// layouts can change along with it; Android only once it is there.
export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subscriptions = [
      Keyboard.addListener(show, () => setVisible(true)),
      Keyboard.addListener(hide, () => setVisible(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return visible;
}

// On the web, Enter in a multi-line field sends and Shift+Enter starts a new
// line, as in any chat. React Native Web ignores `submitBehavior`, so the key
// is caught here; native keeps `onSubmitEditing`. Use as
// `onKeyPress={(event) => sendOnEnter(event, send)}`.
export function sendOnEnter(event: unknown, send: () => void) {
  if (Platform.OS !== 'web') return;
  const key = event as { key?: string; shiftKey?: boolean; nativeEvent?: { isComposing?: boolean }; preventDefault: () => void };
  if (key.key !== 'Enter' || key.shiftKey || key.nativeEvent?.isComposing) return;
  key.preventDefault();
  send();
}
