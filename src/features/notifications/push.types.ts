export type PushSupport =
  /** Push can be turned on from here. */
  | { state: 'available' }
  /** Already on for this device. */
  | { state: 'enabled' }
  /** The person said no; it has to be changed in the phone's settings. */
  | { state: 'blocked' }
  /** Not possible here, with a reason to show. */
  | { state: 'unsupported'; reason: string };

export type EnableResult = { ok: true } | { ok: false; message: string };
