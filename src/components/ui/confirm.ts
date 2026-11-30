import { Alert, Platform } from 'react-native';

// Asks before something that cannot be undone. The system dialog on phones;
// the browser's own on the web, where Alert does nothing.
export function confirm(title: string, message: string, action: string, destructive = true): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}
