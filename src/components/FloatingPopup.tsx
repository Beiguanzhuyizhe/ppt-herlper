import { useEffect, useState } from 'react';
import LookupPanel from '../lookup/LookupPanel';
import { useLookup } from '../lookup/useLookup';
import type { Capture } from '../shared/contracts';
import { useStore } from '../store/useStore';

export default function FloatingPopup() {
  const { session, view } = useLookup();
  const [fallback, setFallback] = useState('');
  const api = window.electronAPI;
  useEffect(() => {
    if (!api) return;
    const start = (source: 'clipboard' | 'ocr') => ({ text, position }: Capture) => {
      const state = useStore.getState();
      const enabled = source === 'ocr' ? state.ocrMode : state.clipboardMode;
      if (!enabled || text.trim().length < 2) return;
      void session.start({
        term: text.trim(), source, position, course: state.desktopCourse.trim() || '未分类', context: '',
      });
    };
    const unsub = [
      api.onClipboardText(start('clipboard')), api.onOcrWord(start('ocr')), api.onPopupAction(session.act),
      useStore.subscribe(state => {
        const source = session.current()?.source;
        if ((source === 'ocr' && !state.ocrMode) || (source === 'clipboard' && !state.clipboardMode)) session.close();
      }),
    ];
    return () => unsub.forEach(off => off());
  }, [api, session]);

  const id = view?.id;
  useEffect(() => () => {
    if (id) void api?.hideSystemPopup(id).catch(() => {});
  }, [api, id]);
  useEffect(() => {
    if (!view || fallback === view.id) return;
    const { id, term, position, source, history, loading, saved, error } = view;
    const fail = () => {
      if (session.current()?.id === id) setFallback(id);
    };
    void api.showSystemPopup({ id, term, position, source, history, loading, saved, error })
      .then(ok => { if (!ok) fail(); }).catch(fail);
  }, [view, session, api, fallback]);
  return view && fallback === view.id ? <LookupPanel view={view} key={view.id} act={session.act} /> : null;
}
