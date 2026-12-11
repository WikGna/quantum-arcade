/** Player actions as plain data. Later slices add Z, pause. */
export type Action = { readonly type: 'X' } | { readonly type: 'H' };
