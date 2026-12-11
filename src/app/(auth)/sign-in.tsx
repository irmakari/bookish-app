import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, type TextInput } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { isValidEmail, isValidUsername, resendSignUpCode, signIn } from '@/features/auth/authApi';
import { ConfirmEmail } from '@/features/auth/ConfirmEmail';
import { codeWaitLeft, noteCodeSent } from '@/features/auth/useCooldown';
import { PasswordField } from '@/features/auth/PasswordField';
import { t } from '@/i18n';

export default function SignInScreen() {
  // An email or a username.
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Set when the account exists but its email was never confirmed.
  // Holds the address the code goes to.
  const [confirming, setConfirming] = useState<string | null>(null);
  // Why the code could not be sent on the way to the confirm screen.
  const [codeFailure, setCodeFailure] = useState<string | undefined>();
  const passwordField = useRef<TextInput>(null);
  const s = t().auth;

  const loginError = isValidEmail(login) || isValidUsername(login) ? undefined : s.loginMissing;
  const passwordError = password ? undefined : s.passwordMissing;

  // Once at a time: the Return key reaches here even while the button is busy.
  const busy = useRef(false);
  const submit = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await trySubmit();
    } finally {
      busy.current = false;
    }
  };

  const trySubmit = async () => {
    setShowErrors(true);
    setFailure(null);
    if (loginError || passwordError) return;
    setSubmitting(true);
    const result = await signIn(login, password);
    // On success the root layout swaps to the signed-in screens by itself.
    if (!result.ok && result.unconfirmed && result.email) {
      // Each try at signing in would send another code: while the last one
      // is still fresh, the confirm screen takes that one instead.
      let failed: string | undefined;
      if (codeWaitLeft('signup', result.email) === 0) {
        const sent = await resendSignUpCode(result.email);
        if (sent.ok || sent.maybeSent) noteCodeSent('signup', result.email);
        failed = sent.ok ? undefined : sent.message;
      }
      setSubmitting(false);
      setCodeFailure(failed);
      setConfirming(result.email);
    } else if (!result.ok) {
      setFailure(result.message);
      setSubmitting(false);
    }
  };

  if (confirming) {
    return <ConfirmEmail email={confirming} initialFailure={codeFailure} onBack={() => setConfirming(null)} />;
  }

  // A message about the last try stops applying once either field changes.
  const typed = (set: (value: string) => void) => (value: string) => {
    set(value);
    setFailure(null);
  };

  return (
    <AuthScreen
      title={s.welcomeBack}
      subtitle={s.shelfWaiting}
      footer={{ prompt: s.noAccount, action: s.signUp, href: '/sign-up' }}
    >
      <TextField
        label={s.login}
        placeholder="user@example.com"
        value={login}
        onChangeText={typed(setLogin)}
        error={showErrors && !!loginError}
        hint={showErrors ? loginError : undefined}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        autoComplete="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordField.current?.focus()}
      />
      <PasswordField
        ref={passwordField}
        label={s.password}
        value={password}
        onChangeText={typed(setPassword)}
        error={showErrors && !!passwordError}
        hint={showErrors ? passwordError : undefined}
        textContentType="password"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {failure ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {failure}
        </Text>
      ) : null}
      <Button label={s.signIn} loading={submitting} onPress={submit} />
      {/* An email already typed here is carried over, not asked twice. */}
      <Link
        href={{ pathname: '/forgot-password', params: isValidEmail(login) ? { email: login.trim() } : {} }}
        style={styles.forgot}
      >
        <Text variant="small" color="textSecondary">
          {s.forgot}
        </Text>
      </Link>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: {
    alignSelf: 'center',
    paddingVertical: 14,
    marginVertical: -14,
  },
});
