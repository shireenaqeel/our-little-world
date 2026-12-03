import { z } from 'zod';

export const email = z.email('Enter a valid email address.').trim().toLowerCase();
export const password = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.');
export const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code from the email.');

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});
export const signUpSchema = z.object({
  displayName: z.string().trim().min(1, 'Tell us your name.').max(50),
  email,
  password,
});
export const verifySchema = z.object({ code });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ code, password });

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type VerifyValues = z.infer<typeof verifySchema>;
export type ForgotValues = z.infer<typeof forgotSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
