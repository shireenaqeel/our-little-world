export type DateFieldProps = {
  label: string;
  /** `YYYY-MM-DD` for dates, `HH:MM` for times, or null when optional and empty. */
  value: string | null;
  onChange: (value: string | null) => void;
  mode?: 'date' | 'time';
  /** Shows a "Clear" button and allows an empty value. */
  optional?: boolean;
  /** `YYYY-MM-DD` bounds, dates only. */
  min?: string;
  max?: string;
  error?: string;
  hint?: string;
};

const pad = (n: number) => String(n).padStart(2, '0');

export function timeToDate(value: string | null): Date {
  const d = new Date();
  const m = value ? /^(\d{2}):(\d{2})$/.exec(value) : null;
  d.setHours(m ? Number(m[1]) : 12, m ? Number(m[2]) : 0, 0, 0);
  return d;
}

export const dateToTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
