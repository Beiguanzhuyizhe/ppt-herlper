import { useEffect, useRef } from 'react';
import { readingSegments } from '../learning/sessions';
import { useStore } from '../store/useStore';

export function useReading(course: string, page: string) {
  const additions = useRef<number[]>([]);
  useEffect(() => {
    if (!page) return;
    let since: number | undefined;
    function flush() {
      if (since === undefined) return;
      const start = since;
      since = undefined;
      const segments = readingSegments(course, start, Date.now(), additions.current);
      additions.current = [];
      for (const segment of segments) useStore.getState().addSession(segment);
    }
    function visibility() {
      if (document.hidden) flush();
      else since ??= Date.now();
    }
    visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [course, page]);
  return () => { if (!document.hidden) additions.current.push(Date.now()); };
}
