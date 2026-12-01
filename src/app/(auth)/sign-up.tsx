import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { TextInput } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { isUsernameAvailable, isValidEmail, MIN_PASSWORD_LENGTH, signUp } from '@/features/auth/authApi';
import { ConfirmEmail } from '@/features/auth/ConfirmEmail';
import { PasswordField } from '@/features/auth/PasswordField';

const HANDLE = /^[a-z0-9._]{3,20}$/;

// A handle made from a name: "İrmak Arı" is "irmakari".
function handleFrom(name: string) {
  return name
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 20);
}

type Availability = 'unknown' | 'checking' | 'free' | 'taken';

// Whether a handle is free, asked a moment after typing stops.
function useAvailability(handle: string): Availability {
  const [answer, setAnswer] = useState<{ handle: string; availability: Availability } | null>(null);
  const valid = HANDLE.test(handle);

  useEffect(() => {
    if (!valid) return;
    let current = true;
    const timer = setTimeout(() => {
      isUsernameAvailable(handle).then((available) => {
        if (!current) return;
        setAnswer({ handle, availability: available === null ? 'unknown' : available ? 'free' : 'taken' });
      });
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [handle, valid]);

  if (!valid) return 'unknown';
  return answer?.handle === handle ? answer.availability : 'checking';
}

export default function SignUpScreen() {
  const [name, setName] = useState('');
  // Follows the name until the reader types one of their own.
  const [typedHandle, setTypedHandle] = useState<string | null>(null);
  const handle = typedHandle ?? handleFrom(name);
  const availability = useAvailability(handle);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const handleField = useRef<TextInput>(null);
  const emailField = useRef<TextInput>(null);
  const passwordField = useRef<TextInput>(null);

  const nameError = name.trim() ? undefined : 'Adını yaz';
  const emailError = isValidEmail(email) ? undefined : 'Geçerli bir e-posta yaz';
  const passwordError = password.length >= MIN_PASSWORD_LENGTH ? undefined : `En az ${MIN_PASSWORD_LENGTH} karakter olmalı`;
  const handleError = !handle
    ? 'Bir kullanıcı adı seç'
    : !HANDLE.test(handle)
      ? '3–20 karakter; küçük harf, rakam, nokta ve alt çizgi'
      : availability === 'taken'
        ? `@${handle} alınmış`
        : undefined;
  const handleNote =
    handleError && (showErrors || availability === 'taken')
      ? handleError
      : availability === 'checking'
        ? 'Bakılıyor…'
        : availability === 'free'
          ? `@${handle} senin olabilir`
          : 'Arkadaşların seni bununla bulur';

  const submit = async () => {
    setShowErrors(true);
    setFailure(null);
    if (nameError || handleError || emailError || passwordError) return;
    setSubmitting(true);
    const result = await signUp(email, password, name, handle);
    if (!result.ok) {
      setFailure(result.message);
      setSubmitting(false);
    } else if (result.value.needsEmailConfirmation) {
      setAwaitingConfirmation(true);
      setSubmitting(false);
    }
    // Otherwise the reader is signed in and the root layout takes over.
  };

  if (awaitingConfirmation) return <ConfirmEmail email={email} onBack={() => router.replace('/sign-in')} />;

  return (
    <AuthScreen
      title="Rafını kur"
      subtitle="Okuduklarını, notlarını ve alıntılarını tek bir yerde topla."
      footer={{ prompt: 'Zaten hesabın var mı?', action: 'Giriş yap', href: '/sign-in' }}
    >
      <TextField
        label="Adın"
        placeholder="user"
        value={name}
        onChangeText={setName}
        error={showErrors && !!nameError}
        hint={showErrors ? nameError : undefined}
        autoComplete="name"
        textContentType="name"
        maxLength={40}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => handleField.current?.focus()}
      />
      <TextField
        ref={handleField}
        label="Kullanıcı adı"
        placeholder="user"
        value={handle}
        onChangeText={(text) => setTypedHandle(text.toLocaleLowerCase('tr-TR').replace(/\s/g, ''))}
        error={!!handleError && (showErrors || availability === 'taken')}
        hint={handleNote}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailField.current?.focus()}
      />
      <TextField
        ref={emailField}
        label="E-posta"
        placeholder="user@example.com"
        value={email}
        onChangeText={setEmail}
        error={showErrors && !!emailError}
        hint={showErrors ? emailError : undefined}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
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
        hint={showErrors ? passwordError : `En az ${MIN_PASSWORD_LENGTH} karakter`}
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {failure ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {failure}
        </Text>
      ) : null}
      <Button label="Hesap oluştur" loading={submitting} onPress={submit} />
    </AuthScreen>
  );
}
