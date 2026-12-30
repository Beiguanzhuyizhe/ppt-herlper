// A source schedules its next read only when its previous read has finished.
// A quick off/on still invalidates the result that was in flight before stop.
function createModes(sources, notify, deliver, clock = { setTimeout, clearTimeout }) {
  const state = { clipboard: false, ocr: false, revision: 0 };
  const controls = {};
  function publish(error) {
    state.revision++;
    notify({ ...state, error });
  }
  for (const [name, source] of Object.entries(sources)) {
    let timer, last, busy = false, epoch = 0;
    function schedule() {
      if (state[name] && !busy) timer = clock.setTimeout(read, source.delay);
    }
    async function read() {
      if (busy || !state[name]) return;
      busy = true;
      const token = epoch;
      try {
        const value = await source.read();
        if (token !== epoch || !state[name]) return;
        const text = value?.text?.trim() ?? '';
        if (text.length >= 2 && text !== last) deliver(name, { ...value, text });
        last = text;
      } catch {
        if (token === epoch) change(false, source.error);
      } finally {
        busy = false;
        schedule();
      }
    }
    function change(enabled, error) {
      if (enabled === state[name]) return;
      epoch++;
      clock.clearTimeout(timer);
      state[name] = enabled;
      try {
        if (enabled) {
          last = source.initial?.()?.trim();
          schedule();
        } else {
          source.stop?.();
          last = undefined;
        }
      } catch {
        state[name] = false;
        error = source.error;
      }
      publish(error);
    }
    controls[name] = change;
  }
  return {
    get: () => ({ ...state }),
    set(name, enabled) {
      if (Object.hasOwn(controls, name) && typeof enabled === 'boolean') controls[name](enabled);
      return { ...state };
    },
    stop() { Object.values(controls).forEach(change => change(false)); },
  };
}
module.exports = { createModes };
