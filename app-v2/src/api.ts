import { supa } from './supa';

/** Calls an edge function and turns its {error} reply into a normal Error message. */
export async function callFn<T = any>(name: string, body?: object): Promise<T> {
  const { data, error } = await supa.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { const j = await (error as any).context?.json?.(); if (j?.error) msg = j.error; } catch { /* keep generic message */ }
    throw new Error(msg);
  }
  return data as T;
}

export const trainerApi = (body: object) => callFn('liftlog-trainer', body);
