import { useLayoutEffect, useState } from 'react';
import type { Lookup } from '../shared/contracts';
import { createSession } from './session';

export function useLookup() {
  const [view, publish] = useState<Lookup>();
  const [session] = useState(() => createSession(publish));
  useLayoutEffect(() => session.close, [session]);
  return { view, session };
}
