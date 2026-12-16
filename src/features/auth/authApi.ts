import type { AuthError } from '@supabase/supabase-js';

import { forgetPushToken } from '@/features/notifications/push';
import { sessionKey, supabase } from '@/lib/supabase';

import { holdSignIn, releaseSignIn } from './AuthProvider';
import { forgetThisPhone } from './forgetThisPhone';
import { fetchFailure, isEmailLogin } from './rules';
import { parseStoredSession } from './storedSession';
import { t } from '@/i18n';

export { isValidEmail, isValidUsername, MIN_PASSWORD_LENGTH } from './rules';

// `maybeSent` marks a code request the server was too slow to answer: the
// email usually still arrives, so the screen should be ready for its code.
type AuthResult<T = undefined> = { ok: true; value: T } | { ok: false; message: string; maybeSent?: boolean };

// The message for a Supabase Auth error code, in the reader's language.
function messageFor(code: string | undefined): string | undefined {
  const errors: Record<string, string> = t().auth.errors;
  return code && code in errors ? errors[code] : undefined;
}

function describe(error: AuthError): string {
  if (error.name === 'AuthRetryableFetchError') return t().auth.errors[fetchFailure(error.status)];
  return messageFor(error.code) ?? t().auth.errors.unknown;
}

// For the requests that email a code, so a slow server is not mistaken for a
// code that will never come.
function sendFailed(error: AuthError): { ok: false; message: string; maybeSent?: boolean } {
  if (error.name !== 'AuthRetryableFetchError') return { ok: false, message: describe(error) };
  const kind = fetchFailure(error.status, true);
  return { ok: false, message: t().auth.errors[kind], maybeSent: kind === 'slowEmail' };
}

// Signs in with an email or a username. A username is turned into the
// account's email by the sign-in function on the server, which keeps the
// email to itself. `email` comes back when the account's email still needs
// confirming, so the code can be sent to it.
// `unconfirmed` says the account exists but its email was never confirmed.
export async function signIn(login: string, password: string): Promise<AuthResult & { email?: string; unconfirmed?: boolean }> {
  const value = login.trim();
  if (isEmailLogin(value)) {
    const { error } = await supabase.auth.signInWithPassword({ email: value, password });
    return error
      ? { ok: false, message: describe(error), email: value, unconfirmed: error.code === 'email_not_confirmed' }
      : { ok: true, value: undefined };
  }

  const { data, error } = await supabase.functions.invoke<{
    access_token?: string;
    refresh_token?: string;
    error?: string;
    email?: string;
  }>('sign-in', { body: { username: value, password } });
  // Only a request that never left the phone is the reader's connection; an
  // error answer from the function or its relay is the server's.
  if (error || !data) {
    return { ok: false, message: t().auth.errors[error?.name === 'FunctionsFetchError' || !error ? 'offline' : 'server'] };
  }
  if (data.error) {
    const message =
      data.error === 'invalid_credentials' ? t().auth.errors.invalid_username : messageFor(data.error) ?? t().auth.errors.unknown;
    return { ok: false, message, email: data.email, unconfirmed: data.error === 'email_not_confirmed' };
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
  if (error) return sendFailed(error);
  // With email confirmation on, an address that already has an account gets
  // no error, so as not to tell strangers who is signed up: the user comes
  // back without identities and no email is sent. Waiting for a code that
  // never comes is worse than saying so here.
  if (data.user && data.user.identities?.length === 0) return { ok: false, message: t().auth.errors.user_already_exists };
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
  return error ? sendFailed(error) : { ok: true, value: undefined };
}

// Emails a one-time code. Succeeds even when no account uses the address,
// so the screen never reveals who has an account.
export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  return error ? sendFailed(error) : { ok: true, value: undefined };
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

// The account signed in on this phone, from the session it keeps: asking
// Supabase could mean waiting on a refresh.
function signedInId(): string | null {
  try {
    return parseStoredSession(localStorage.getItem(sessionKey))?.user.id ?? null;
  } catch {
    return null;
  }
}

// Signs out of this device only; the reader stays signed in on their others.
// Works offline too: the session here is dropped even if the server cannot
// be told. The phone stops getting the account's notifications first, if
// the server answers in time. It forgets its copy of the account the moment
// the session goes (AuthProvider), and once more here, after any write that
// was still on its way has landed.
//
// The reader was told what signing out does to changes not saved yet
// (settings), so those of this account go too.
export async function signOut(): Promise<AuthResult> {
  const leaving = signedInId();
  await Promise.race([forgetPushToken(), new Promise((resolve) => setTimeout(resolve, 3000))]);
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  forgetThisPhone(false, leaving);
  if (error) return { ok: false, message: describe(error) };
  return { ok: true, value: undefined };
}

// Removes the account and everything kept under it, for good: the files
// in storage too, which only the delete-account function on the server can
// reach. If anything is left it fails as a whole and can simply be retried.
// The phone's copy of the account goes with it.
export async function deleteAccount(): Promise<AuthResult> {
  const leaving = signedInId();
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (error) return { ok: false, message: t().auth.errors.deleteFailed };
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  forgetThisPhone(true, leaving);
  return { ok: true, value: undefined };
}
