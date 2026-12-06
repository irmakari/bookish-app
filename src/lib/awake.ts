import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

// Whether the screen this is on is in view: its tab or page is the one
// showing, and the app is in front. Endless little animations (the shelf
// cat, the candle, the fairy lights) run only then, so a shelf left behind
// another page or with the phone locked costs nothing.
export function useAwake(): boolean {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => setActive(next === 'active'));
    return () => subscription.remove();
  }, []);
  return focused && active;
}
