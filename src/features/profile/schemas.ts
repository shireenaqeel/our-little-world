import { z } from 'zod';

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Tell us your name.')
    .max(50, 'Keep it under 50 characters.'),
  timezone: z
    .string()
    .trim()
    .min(1)
    .refine((tz) => {
      try {
        Intl.DateTimeFormat('en', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, 'Use a timezone like Europe/London or Asia/Kolkata.'),
});

export type ProfileValues = z.infer<typeof profileSchema>;
