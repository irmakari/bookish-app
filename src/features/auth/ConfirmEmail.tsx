import { useState } from 'react';

import { Button, Text, TextField } from '@/components/ui';

import { AuthScreen } from './AuthScreen';
import { resendSignUpCode, verifySignUpCode } from './authApi';
import { isEmailCode } from './rules';
import { useCodeCooldown } from './useCooldown';
import { t } from '@/i18n';

type ConfirmEmailProps = {
  email: string;
  // Back to the screen this came from, to fix a typo or sign in instead.
  onBack: () => void;
  // What the way back says: "Use a different email" after signing up.
  backLabel?: string;
  // Set when the code could not be sent on the way here.
  initialFailure?: string;
};

// The last step of a new account: the code from the confirmation email.
export function ConfirmEmail({ email, onBack, backLabel, initialFailure }: ConfirmEmailProps) {
  const [code, setCode] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(initialFailure ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // The screen that led here noted the code it sent, so the wait carries on.
  const cooldown = useCodeCooldown('signup', email);

  const s = t().auth;
  const codeError = isEmailCode(code) ? undefined : s.codeMissing;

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
    if (result.ok || result.maybeSent) {
      cooldown.start();
      setCode('');
      setShowErrors(false);
      setNotice(result.ok ? s.newCodeSent : result.message);
    } else {
      setFailure(result.message);
    }
  };

  return (
    <AuthScreen title={s.confirmTitle} subtitle={s.confirmSubtitle(email.trim())}>
      <TextField
        label={s.code}
        value={code}
        onChangeText={(text) => {
          setCode(text.replace(/[^0-9]/g, ''));
          setFailure(null);
        }}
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
      <Button
        variant="quiet"
        label={cooldown.left ? s.resendIn(cooldown.left) : s.resend}
        disabled={submitting || cooldown.left > 0}
        onPress={resend}
      />
      <Button variant="quiet" label={backLabel ?? s.goBack} disabled={submitting} onPress={onBack} />
    </AuthScreen>
  );
}
