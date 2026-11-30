import { useState } from 'react';

import { Button, Text, TextField } from '@/components/ui';

import { AuthScreen } from './AuthScreen';
import { resendSignUpCode, verifySignUpCode } from './authApi';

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

  const codeError = /^\d{6,10}$/.test(code.trim()) ? undefined : 'E-postadaki kodu yaz';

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
      setNotice('Yeni bir kod gönderdik.');
    } else {
      setFailure(result.message);
    }
  };

  return (
    <AuthScreen title="E-postanı doğrula" subtitle={`${email.trim()} adresine bir kod gönderdik. Kodu aşağıya yaz.`}>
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
      <Button label="Doğrula" loading={submitting} onPress={confirm} />
      <Button variant="quiet" label="Kodu tekrar gönder" disabled={submitting} onPress={resend} />
      <Button variant="quiet" label="Geri dön" disabled={submitting} onPress={onBack} />
    </AuthScreen>
  );
}
