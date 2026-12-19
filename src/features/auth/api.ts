import { clearWidget } from '@/features/widget/native';
import { supabase } from '@/services/supabase/client';
import { deviceTimezone } from '@/lib/timezone';

// Resolves to true when a confirmation code was emailed. When the project has
// email confirmation turned off, sign-up signs in straight away instead.
export async function signUp(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { display_name: input.displayName, timezone: deviceTimezone() } },
  });
  if (error) throw error;
  return !data.session;
}

export async function verifySignUp(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

export async function resendSignUpCode(email: string) {
  const { error } = await supabase.auth.resend({ type: 'signup', email });
  if (error) throw error;
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

export async function resetPassword(email: string, token: string, newPassword: string) {
  const { error: verifyError } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
  if (verifyError) throw verifyError;
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  // Take your partner's details off the home screen too.
  await clearWidget();
}
