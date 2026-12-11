/** Player actions as plain data. Later slices add Z, pause. */
export type Action =
  | { readonly type: 'X' }
  | { readonly type: 'H' }
  /** Ignored by applyAction; main.ts starts a new run on it when `canRestart`. */
  | { readonly type: 'restart' };
