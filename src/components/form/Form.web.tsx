import { useState } from 'react';

import type { FormProps } from './Form';

/**
 * Wraps fields in a real <form> so browsers recognise the sign-in and offer to
 * save the password. Submitting goes through `requestSubmit()`, which fires the
 * submit event password managers listen for; the default navigation is
 * cancelled, so nothing is ever posted anywhere.
 */
export function Form({ onSubmit, username, children }: FormProps) {
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const submit = () => form?.requestSubmit();

  return (
    <form
      ref={setForm}
      noValidate
      style={{ display: 'contents' }}
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
    >
      {username ? (
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={username}
          readOnly
          hidden
        />
      ) : null}
      {children(submit)}
    </form>
  );
}
