// Turns backend errors into short, human messages. Never shows raw error text
// that could leak internals.
const known: [RegExp, string][] = [
  [/recovery code: wrong_password/, 'That password isn’t right.'],
  [/recovery code: locked/, 'Too many wrong tries. Please wait an hour and try again.'],
  [/recovery code: invalid/, 'That email and recovery code don’t match.'],
  [/recovery code: weak_password/, 'Use at least 10 characters with letters and numbers.'],
  [/invalid login credentials/i, 'That email and password don’t match.'],
  [/email not confirmed/i, 'Please confirm your email first.'],
  [
    /error sending .*email|sending.*(confirmation|recovery)/i,
    'We couldn’t send the email just now. Please try again in a few minutes.',
  ],
  [/invite-only/i, 'This app is private. Ask the owner to add your email.'],
  [/user already registered/i, 'An account with this email already exists.'],
  [/token has expired|otp.*(expired|invalid)|invalid.*otp/i, 'That code is wrong or has expired.'],
  [/password should/i, 'Use at least 10 characters with letters and numbers.'],
  [/rate limit|too many/i, 'Too many attempts. Please wait a moment and try again.'],
  [/already in a workspace/i, 'You’re already in a shared space.'],
  [/two members/i, 'This space already has two people.'],
  [/network|fetch/i, 'You seem to be offline. Please try again.'],
];

export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  for (const [pattern, text] of known) {
    if (pattern.test(message)) return text;
  }
  return 'Something went wrong. Please try again.';
}
