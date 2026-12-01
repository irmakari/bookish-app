import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, type TextInput } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { EMAIL_NOT_CONFIRMED, isValidEmail, isValidUsername, resendSignUpCode, signIn } from '@/features/auth/authApi';
import { ConfirmEmail } from '@/features/auth/ConfirmEmail';
import { PasswordField } from '@/features/auth/PasswordField';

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
  const passwordField = useRef<TextInput>(null);

  const loginError = isValidEmail(login) || isValidUsername(login) ? undefined : 'E-postanı ya da kullanıcı adını yaz';
  const passwordError = password ? undefined : 'Şifreni yaz';

  const submit = async () => {
    setShowErrors(true);
    setFailure(null);
    if (loginError || passwordError) return;
    setSubmitting(true);
    const result = await signIn(login, password);
    // On success the root layout swaps to the signed-in screens by itself.
    if (!result.ok && result.message === EMAIL_NOT_CONFIRMED && result.email) {
      await resendSignUpCode(result.email);
      setSubmitting(false);
      setConfirming(result.email);
    } else if (!result.ok) {
      setFailure(result.message);
      setSubmitting(false);
    }
  };

  if (confirming) return <ConfirmEmail email={confirming} onBack={() => setConfirming(null)} />;

  return (
    <AuthScreen
      title="Tekrar hoş geldin"
      subtitle="Rafın seni bekliyor."
      footer={{ prompt: 'Hesabın yok mu?', action: 'Kayıt ol', href: '/sign-up' }}
    >
      <TextField
        label="E-posta ya da kullanıcı adı"
        placeholder="user@example.com"
        value={login}
        onChangeText={setLogin}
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
        label="Şifre"
        value={password}
        onChangeText={setPassword}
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
      <Button label="Giriş yap" loading={submitting} onPress={submit} />
      <Link href="/forgot-password" style={styles.forgot}>
        <Text variant="small" color="textSecondary">
          Şifreni mi unuttun?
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
