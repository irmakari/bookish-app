import { useEffect, useRef, useState } from 'react';
import { StyleSheet, type TextInput } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { isUsernameAvailable, signUp } from '@/features/auth/authApi';
import { HANDLE, handleFrom, isValidEmail, MIN_PASSWORD_LENGTH } from '@/features/auth/rules';
import { ConfirmEmail } from '@/features/auth/ConfirmEmail';
import { noteCodeSent } from '@/features/auth/useCooldown';
import { PasswordField } from '@/features/auth/PasswordField';
import { t } from '@/i18n';
import { openLegalPage } from '@/lib/legalLinks';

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
  const [codeNote, setCodeNote] = useState<string | undefined>();
  const handleField = useRef<TextInput>(null);
  const emailField = useRef<TextInput>(null);
  const passwordField = useRef<TextInput>(null);
  const s = t().auth;

  const nameError = name.trim() ? undefined : s.nameMissing;
  const emailError = isValidEmail(email) ? undefined : s.emailInvalid;
  const passwordError = password.length >= MIN_PASSWORD_LENGTH ? undefined : s.passwordTooShort(MIN_PASSWORD_LENGTH);
  const handleError = !handle
    ? s.handleMissing
    : !HANDLE.test(handle)
      ? s.handleRules
      : availability === 'taken'
        ? s.handleTaken(handle)
        : undefined;
  const handleNote =
    handleError && (showErrors || availability === 'taken')
      ? handleError
      : availability === 'checking'
        ? s.handleChecking
        : availability === 'free'
          ? s.handleFree(handle)
          : s.handleNote;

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
    if (nameError || handleError || emailError || passwordError) return;
    setSubmitting(true);
    const result = await signUp(email, password, name, handle);
    setCodeNote(undefined);
    if (!result.ok && result.maybeSent) {
      // The server was slow, but the account and its code usually come
      // through: wait for the code rather than ask to sign up again.
      noteCodeSent('signup', email);
      setCodeNote(result.message);
      setAwaitingConfirmation(true);
      setSubmitting(false);
    } else if (!result.ok) {
      setFailure(result.message);
      setSubmitting(false);
    } else if (result.value.needsEmailConfirmation) {
      noteCodeSent('signup', email);
      setAwaitingConfirmation(true);
      setSubmitting(false);
    }
    // Otherwise the reader is signed in and the root layout takes over.
  };

  // Back to the form as it was filled, so a mistyped address can be fixed.
  if (awaitingConfirmation) {
    return (
      <ConfirmEmail
        email={email}
        backLabel={s.changeEmail}
        initialFailure={codeNote}
        onBack={() => setAwaitingConfirmation(false)}
      />
    );
  }

  // A message about the last try stops applying once any field changes.
  const typed = (set: (value: string) => void) => (value: string) => {
    set(value);
    setFailure(null);
  };

  return (
    <AuthScreen
      title={s.signUpTitle}
      subtitle={s.signUpSubtitle}
      footer={{ prompt: s.alreadyHave, action: s.signIn, href: '/sign-in' }}
    >
      <TextField
        label={s.yourName}
        placeholder={s.namePlaceholder}
        value={name}
        onChangeText={typed(setName)}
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
        label={s.handle}
        placeholder={handleFrom(s.namePlaceholder)}
        value={handle}
        onChangeText={typed((text) => setTypedHandle(handleFrom(text)))}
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
        label={s.email}
        placeholder="user@example.com"
        value={email}
        onChangeText={typed(setEmail)}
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
        label={s.password}
        value={password}
        onChangeText={typed(setPassword)}
        error={showErrors && !!passwordError}
        hint={showErrors ? passwordError : s.passwordHint(MIN_PASSWORD_LENGTH)}
        // Not newPassword: without an associated domain iOS offers a strong
        // password it cannot keep with the site, and on some setups the field
        // locks behind its yellow cover. Back to newPassword with webcredentials.
        textContentType="password"
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {failure ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {failure}
        </Text>
      ) : null}
      <Button label={s.createAccount} loading={submitting} onPress={submit} />
      {/* Creating the account is agreeing to the terms (App Store 1.2: readers
          share content, so the rules must be agreed to). */}
      <Text variant="small" color="textSecondary" align="center">
        {s.agree.before}
        <Text variant="small" accessibilityRole="link" onPress={() => openLegalPage('terms')} style={styles.link}>
          {s.agree.terms}
        </Text>
        {s.agree.middle}
        <Text variant="small" accessibilityRole="link" onPress={() => openLegalPage('privacy')} style={styles.link}>
          {s.agree.privacy}
        </Text>
        {s.agree.after}
      </Text>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  link: {
    textDecorationLine: 'underline',
  },
});
