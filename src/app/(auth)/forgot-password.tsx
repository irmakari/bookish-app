import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button, Text, TextField } from '@/components/ui';
import { AuthScreen } from '@/features/auth/AuthScreen';
import {
  cancelPasswordReset,
  isValidEmail,
  MIN_PASSWORD_LENGTH,
  requestPasswordReset,
  saveNewPassword,
  verifyResetCode,
} from '@/features/auth/authApi';
import { PasswordField } from '@/features/auth/PasswordField';

type Step = 'email' | 'code' | 'password';

// Three steps: the email to send a code to, the code, then a new password.
export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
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

  const emailError = isValidEmail(email) ? undefined : 'Geçerli bir e-posta yaz';
  const codeError = /^\d{6,10}$/.test(code.trim()) ? undefined : 'E-postadaki kodu yaz';
  const passwordError = password.length >= MIN_PASSWORD_LENGTH ? undefined : `En az ${MIN_PASSWORD_LENGTH} karakter olmalı`;

  const run = async (check: string | undefined, action: () => Promise<{ ok: boolean; message?: string }>, next?: Step) => {
    setShowErrors(true);
    setFailure(null);
    if (check) return;
    setSubmitting(true);
    const result = await action();
    setSubmitting(false);
    if (!result.ok) {
      setFailure(result.message ?? 'Bir şeyler ters gitti.');
      return;
    }
    setShowErrors(false);
    if (next) setStep(next);
  };

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in');
  };

  const title = step === 'email' ? 'Şifreni sıfırla' : step === 'code' ? 'Kodu yaz' : 'Yeni şifre';
  const subtitle =
    step === 'email'
      ? 'Hesabının e-postasını yaz; sana bir kod gönderelim.'
      : step === 'code'
        ? `${email.trim()} adresine gelen kodu yaz.`
        : 'Yeni şifreni belirle.';

  return (
    <AuthScreen title={title} subtitle={subtitle}>
      {step === 'email' ? (
        <TextField
          label="E-posta"
          placeholder="user@example.com"
          value={email}
          onChangeText={setEmail}
          error={showErrors && !!emailError}
          hint={showErrors ? emailError : undefined}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
        />
      ) : null}
      {step === 'code' ? (
        <TextField
          label="Kod"
          value={code}
          onChangeText={(text) => setCode(text.replace(/[^0-9]/g, ''))}
          error={showErrors && !!codeError}
          hint={showErrors ? codeError : undefined}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={10}
        />
      ) : null}
      {step === 'password' ? (
        <PasswordField
          label="Yeni şifre"
          value={password}
          onChangeText={setPassword}
          error={showErrors && !!passwordError}
          hint={showErrors ? passwordError : `En az ${MIN_PASSWORD_LENGTH} karakter`}
          textContentType="newPassword"
          autoComplete="new-password"
        />
      ) : null}
      {failure ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {failure}
        </Text>
      ) : null}
      {step === 'email' ? (
        <Button label="Kod gönder" loading={submitting} onPress={() => run(emailError, () => requestPasswordReset(email), 'code')} />
      ) : null}
      {step === 'code' ? (
        <Button label="Devam" loading={submitting} onPress={() => run(codeError, () => verifyResetCode(email, code), 'password')} />
      ) : null}
      {step === 'password' ? (
        // Once saved, the reader is signed in and the root layout takes over.
        <Button label="Şifreyi kaydet" loading={submitting} onPress={() =>
            run(passwordError, async () => {
              // Saving signs the reader in and closes this screen: not a cancel.
              saving.current = true;
              const result = await saveNewPassword(password);
              if (!result.ok) saving.current = false;
              return result;
            })
          }
        />
      ) : null}
      <Button variant="quiet" label="Vazgeç" disabled={submitting} onPress={back} />
    </AuthScreen>
  );
}
