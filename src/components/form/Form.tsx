import type { ReactNode } from 'react';

export type FormProps = {
  onSubmit: () => unknown;
  /** Account name for password managers when the form has no visible username field. */
  username?: string;
  children: (submit: () => void) => ReactNode;
};

// Native: no form element. Submitting calls the handler directly.
export function Form({ onSubmit, children }: FormProps) {
  return <>{children(() => void onSubmit())}</>;
}
