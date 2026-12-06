import type { AuthError } from '@supabase/supabase-js';

import { forgetPushToken } from '@/features/notifications/push';
import { supabase } from '@/lib/supabase';

import { holdSignIn, releaseSignIn } from './AuthProvider';

export const MIN_PASSWORD_LENGTH = 8;

type AuthResult<T = undefined> = { ok: true; value: T } | { ok: false; message: string };

export const EMAIL_NOT_CONFIRMED = 'E-posta adresin henüz doğrulanmadı.';

const messages: Record<string, string> = {
  invalid_credentials: 'E-posta ya da şifre yanlış.',
  email_not_confirmed: EMAIL_NOT_CONFIRMED,
  user_already_exists: 'Bu e-posta ile zaten bir hesap var.',
  email_exists: 'Bu e-posta ile zaten bir hesap var.',
  weak_password: 'Şifre çok zayıf. Daha uzun bir şifre dene.',
  email_address_invalid: 'Bu e-posta adresi geçerli değil.',
  validation_failed: 'Bu e-posta adresi geçerli değil.',
  over_email_send_rate_limit: 'Çok fazla deneme oldu. Birkaç dakika sonra tekrar dene.',
  over_request_rate_limit: 'Çok fazla deneme oldu. Birkaç dakika sonra tekrar dene.',
  signup_disabled: 'Şu an yeni hesap açılamıyor.',
  otp_expired: 'Kodun süresi dolmuş ya da kod yanlış. Yeni bir kod iste.',
  same_password: 'Yeni şifre eskisiyle aynı olamaz.',
};

function describe(error: AuthError): string {
  if (error.name === 'AuthRetryableFetchError') return 'Bağlantı kurulamadı. İnternetini kontrol et.';
  return (error.code && messages[error.code]) || 'Bir şeyler ters gitti. Tekrar dene.';
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// A username as it is kept on profiles, with or without a leading @.
export function isValidUsername(value: string) {
  return /^@?[a-z0-9._]{3,20}$/i.test(value.trim());
}

// Signs in with an email or a username. A username is turned into the
// account's email by the sign-in function on the server, which keeps the
// email to itself. `email` comes back when the account's email still needs
// confirming, so the code can be sent to it.
export async function signIn(login: string, password: string): Promise<AuthResult & { email?: string }> {
  const value = login.trim();
  if (value.includes('@') && !value.startsWith('@')) {
    const { error } = await supabase.auth.signInWithPassword({ email: value, password });
    return error ? { ok: false, message: describe(error), email: value } : { ok: true, value: undefined };
  }

  const { data, error } = await supabase.functions.invoke<{
    access_token?: string;
    refresh_token?: string;
    error?: string;
    email?: string;
  }>('sign-in', { body: { username: value, password } });
  if (error || !data) return { ok: false, message: 'Bağlantı kurulamadı. İnternetini kontrol et.' };
  if (data.error) {
    const message =
      data.error === 'invalid_credentials' ? 'Kullanıcı adı ya da şifre yanlış.' : messages[data.error] ?? 'Bir şeyler ters gitti. Tekrar dene.';
    return { ok: false, message, email: data.email };
  }
  const { error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token!,
    refresh_token: data.refresh_token!,
  });
  return sessionError ? { ok: false, message: describe(sessionError) } : { ok: true, value: undefined };
}

// Resolves to whether the account still needs its email confirmed. When it
// does not, the user is signed in immediately.
export async function signUp(
  email: string,
  password: string,
  displayName: string,
  // Kept by the profile when still free once the account is made.
  username: string,
): Promise<AuthResult<{ needsEmailConfirmation: boolean }>> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: displayName.trim(), username } },
  });
  if (error) return { ok: false, message: describe(error) };
  return { ok: true, value: { needsEmailConfirmation: data.session === null } };
}

// Whether nobody has this username yet. Asked before there is an account,
// while it is typed. Null when it could not be asked, as when offline.
export async function isUsernameAvailable(username: string): Promise<boolean | null> {
  const { data, error } = await supabase.rpc('username_available', { name: username });
  return error ? null : data === true;
}

// A new account is confirmed with a code from its email rather than a link,
// so no browser is needed. A right code signs the user in.
export async function verifySignUpCode(email: string, code: string): Promise<AuthResult> {
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'signup' });
  return error ? { ok: false, message: describe(error) } : { ok: true, value: undefined };
}

export async function resendSignUpCode(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
  return error ? { ok: false, message: describe(error) } : { ok: true, value: undefined };
}

// Emails a one-time code. Succeeds even when no account uses the address,
// so the screen never reveals who has an account.
export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  return error ? { ok: false, message: describe(error) } : { ok: true, value: undefined };
}

// Trades the emailed code for a session. The app stays on the reset screen
// until `saveNewPassword` succeeds or the reset is cancelled.
export async function verifyResetCode(email: string, code: string): Promise<AuthResult> {
  holdSignIn();
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
  if (error) {
    releaseSignIn();
    return { ok: false, message: describe(error) };
  }
  return { ok: true, value: undefined };
}

// If the password is refused the code stays used, so the user can try another
// password without asking for a new code.
export async function saveNewPassword(newPassword: string): Promise<AuthResult> {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, message: describe(error) };
  releaseSignIn();
  return { ok: true, value: undefined };
}

// Leaving the screen halfway drops the recovery session, so the old password
// still applies and the user is not signed in behind their back.
export async function cancelPasswordReset(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  releaseSignIn();
}

// Signs out of this device only; the reader stays signed in on their others.
// Works offline too: the session here is dropped even if the server cannot
// be told. The phone stops getting the account's notifications first, if
// the server answers in time.
export async function signOut(): Promise<AuthResult> {
  await Promise.race([forgetPushToken(), new Promise((resolve) => setTimeout(resolve, 3000))]);
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  return error ? { ok: false, message: describe(error) } : { ok: true, value: undefined };
}

// Removes the account and everything kept under it, for good: the files
// in storage too, which only the delete-account function on the server can
// reach. If anything is left it fails as a whole and can simply be retried.
export async function deleteAccount(): Promise<AuthResult> {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (error) return { ok: false, message: 'Hesap silinemedi. Tekrar dene.' };
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  return { ok: true, value: undefined };
}
