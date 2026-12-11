/** Player actions as plain data. Later slices add pause. */
export type Action =
  | { readonly type: 'X' }
  | { readonly type: 'H' }
  /** Phase flip; no cooldown. */
  | { readonly type: 'Z' }
  /** Ignored by applyAction; main.ts starts a new run on it when `canRestart`. */
  | { readonly type: 'restart' };
