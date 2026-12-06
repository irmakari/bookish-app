import { useState } from 'react';

import { Button, Text, TextField } from '@/components/ui';

import { AuthScreen } from './AuthScreen';
import { resendSignUpCode, verifySignUpCode } from './authApi';
import { t } from '@/i18n';

type ConfirmEmailProps = {
  email: string;
  // Back to the screen this came from, to fix a typo or sign in instead.
  onBack: () => void;
};

// The last step of a new account: the code from the confirmation email.
export function ConfirmEmail({ email, onBack }: ConfirmEmailProps) {
  const [code, setCode] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const s = t().auth;
  const codeError = /^\d{6,10}$/.test(code.trim()) ? undefined : s.codeMissing;

  const confirm = async () => {
    setShowErrors(true);
    setFailure(null);
    setNotice(null);
    if (codeError) return;
    setSubmitting(true);
    const result = await verifySignUpCode(email, code);
    // On success the user is signed in and the root layout takes over.
    if (!result.ok) {
      setFailure(result.message);
      setSubmitting(false);
    }
  };

  const resend = async () => {
    setFailure(null);
    setNotice(null);
    setSubmitting(true);
    const result = await resendSignUpCode(email);
    setSubmitting(false);
    if (result.ok) {
      setCode('');
      setShowErrors(false);
      setNotice(s.newCodeSent);
    } else {
      setFailure(result.message);
    }
  };

  return (
    <AuthScreen title={s.confirmTitle} subtitle={s.confirmSubtitle(email.trim())}>
      <TextField
        label={s.code}
        value={code}
        onChangeText={(text) => setCode(text.replace(/[^0-9]/g, ''))}
        error={showErrors && !!codeError}
        hint={showErrors ? codeError : undefined}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={10}
        returnKeyType="go"
        onSubmitEditing={confirm}
      />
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
      <Button label={s.verify} loading={submitting} onPress={confirm} />
      <Button variant="quiet" label={s.resend} disabled={submitting} onPress={resend} />
      <Button variant="quiet" label={s.goBack} disabled={submitting} onPress={onBack} />
    </AuthScreen>
  );
}
