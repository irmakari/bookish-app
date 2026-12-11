import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button, Text, TextField } from '@/components/ui';
import { AuthScreen } from '@/features/auth/AuthScreen';
import {
  cancelPasswordReset,
  requestPasswordReset,
  saveNewPassword,
  verifyResetCode,
} from '@/features/auth/authApi';
import { PasswordField } from '@/features/auth/PasswordField';
import { isEmailCode, isValidEmail, MIN_PASSWORD_LENGTH } from '@/features/auth/rules';
import { useCodeCooldown } from '@/features/auth/useCooldown';
import { t } from '@/i18n';

type Step = 'email' | 'code' | 'password';

// Three steps: the email to send a code to, the code, then a new password.
// An email typed on the sign-in form comes along, so it is not asked twice.
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Per address, and remembered: a code asked for a moment ago is not sent twice.
  const cooldown = useCodeCooldown('reset', email);
  // Once a code is accepted there is a half-open recovery session. However
  // the screen is left before the new password is saved (the button, the
  // edge swipe, Android's back), it is dropped, so nobody is signed in by it.
  const stepNow = useRef<Step>('email');
  const saving = useRef(false);
  useEffect(() => {
    stepNow.current = step;
  }, [step]);
  useEffect(
    () => () => {
      if (stepNow.current !== 'email' && !saving.current) cancelPasswordReset();
    },
    [],
  );

  const s = t().auth;
  const emailError = isValidEmail(email) ? undefined : s.emailInvalid;
  const codeError = isEmailCode(code) ? undefined : s.codeMissing;
  const passwordError = password.length >= MIN_PASSWORD_LENGTH ? undefined : s.passwordTooShort(MIN_PASSWORD_LENGTH);

  // Once at a time: the Return key reaches here even while the button is busy.
  const busy = useRef(false);
  const run = async (check: string | undefined, action: () => Promise<{ ok: boolean; message?: string }>, next?: Step) => {
    if (busy.current) return;
    setShowErrors(true);
    setFailure(null);
    setNotice(null);
    if (check) return;
    busy.current = true;
    setSubmitting(true);
    let result: { ok: boolean; message?: string };
    try {
      result = await action();
    } catch {
      result = { ok: false };
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
    if (!result.ok) {
      setFailure(result.message ?? s.errors.unknownShort);
      return;
    }
    setShowErrors(false);
    if (next) setStep(next);
  };

  // A message about the last try stops applying once the field changes.
  const typed = (set: (value: string) => void) => (value: string) => {
    set(value);
    setFailure(null);
  };

  const sendCode = () =>
    run(
      emailError,
      async () => {
        // A code went to this address a moment ago: use that one.
        if (cooldown.left > 0) {
          setNotice(s.codeAlreadySent);
          return { ok: true };
        }
        const result = await requestPasswordReset(email);
        if (!result.ok && result.maybeSent) {
          // The server was slow, but the code usually still comes: be ready for it.
          cooldown.start();
          setNotice(result.message);
          return { ok: true };
        }
        if (result.ok) cooldown.start();
        return result;
      },
      'code',
    );

  const sendAgain = async () => {
    if (busy.current) return;
    setFailure(null);
    setNotice(null);
    busy.current = true;
    setSubmitting(true);
    const result = await requestPasswordReset(email).finally(() => {
      busy.current = false;
      setSubmitting(false);
    });
    if (!result.ok && !result.maybeSent) {
      setFailure(result.message);
      return;
    }
    cooldown.start();
    setCode('');
    setShowErrors(false);
    setNotice(result.ok ? s.newCodeSent : result.message);
  };

  // Back to the first step to fix a mistyped address.
  const changeEmail = () => {
    setStep('email');
    setCode('');
    setFailure(null);
    setNotice(null);
    setShowErrors(false);
  };

  const checkCode = () => run(codeError, () => verifyResetCode(email, code), 'password');

  // Once saved, the reader is signed in and the root layout takes over.
  const savePassword = () =>
    run(passwordError, async () => {
      // Saving signs the reader in and closes this screen: not a cancel.
      saving.current = true;
      const result = await saveNewPassword(password);
      if (!result.ok) saving.current = false;
      return result;
    });

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in');
  };

  const title = step === 'email' ? s.resetTitle : step === 'code' ? s.codeTitle : s.newPasswordTitle;
  const subtitle =
    step === 'email' ? s.resetSubtitle : step === 'code' ? s.codeSubtitle(email.trim()) : s.newPasswordSubtitle;

  return (
    <AuthScreen title={title} subtitle={subtitle}>
      {step === 'email' ? (
        <TextField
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
          returnKeyType="send"
          onSubmitEditing={sendCode}
        />
      ) : null}
      {step === 'code' ? (
        <TextField
          label={s.code}
          value={code}
          onChangeText={typed((text) => setCode(text.replace(/[^0-9]/g, '')))}
          error={showErrors && !!codeError}
          hint={showErrors ? codeError : undefined}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={10}
          returnKeyType="go"
          onSubmitEditing={checkCode}
        />
      ) : null}
      {step === 'password' ? (
        <PasswordField
          label={s.newPassword}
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
          onSubmitEditing={savePassword}
        />
      ) : null}
      {failure ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {failure}
        </Text>
      ) : null}
      {notice ? (
        <Text variant="small" color="textSecondary" accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}
      {step === 'email' ? <Button label={s.sendCode} loading={submitting} onPress={sendCode} /> : null}
      {step === 'code' ? (
        <>
          <Button label={s.continue} loading={submitting} onPress={checkCode} />
          <Button
            variant="quiet"
            label={cooldown.left ? s.resendIn(cooldown.left) : s.resend}
            disabled={submitting || cooldown.left > 0}
            onPress={sendAgain}
          />
          <Button variant="quiet" label={s.changeEmail} disabled={submitting} onPress={changeEmail} />
        </>
      ) : null}
      {step === 'password' ? <Button label={s.savePassword} loading={submitting} onPress={savePassword} /> : null}
      <Button variant="quiet" label={t().common.cancel} disabled={submitting} onPress={back} />
    </AuthScreen>
  );
}
