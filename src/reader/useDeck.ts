import { useEffect, useRef, useState } from 'react';
import { type Deck, openDeck } from './deck';

export function useDeck() {
  const [deck, setDeck] = useState<Deck>();
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<AbortController>();
  const active = useRef<Deck>();
  function dispose() {
    pending.current?.abort();
    active.current?.close();
    active.current = undefined;
  }
  useEffect(() => dispose, []);

  function close() {
    dispose();
    setDeck(undefined);
    setLoading(false);
    setError('');
    setIndex(0);
  }

  function select(file: File) {
    close();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    void openDeck(file, controller.signal).then(next => {
      if (controller.signal.aborted) return next.close();
      active.current = next;
      setDeck(next);
    }).catch(err => {
      if (!controller.signal.aborted) setError('无法打开课件。' + (err as Error).message);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return false; // Ant Upload must never POST local slides.
  }
  return { deck, index, loading, error, close, select, setIndex };
}
