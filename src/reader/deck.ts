import PptxViewJS, { type PPTXViewer } from 'pptxviewjs';
import { parsePPTX } from '../services/pptParser';

export async function openDeck(file: File, signal: AbortSignal) {
  const bytes = await file.arrayBuffer();
  const pageIndex = await parsePPTX(bytes, signal);
  signal.throwIfAborted();
  const viewer = new PptxViewJS.PPTXViewer({ debug: false, autoChartRerenderDelayMs: 0 });
  let fallback = '';
  try {
    await viewer.loadFile(bytes);
    // The runtime exposes presentation.slideIds, although 1.1.9 does not declare it.
    const ids = (viewer as PPTXViewer & { presentation?: { slideIds?: string[] } }).presentation?.slideIds;
    if (viewer.getSlideCount() !== pageIndex.slides.length ||
        !ids || pageIndex.slides.some((page, i) => page.id !== ids[i])) {
      fallback = '无法确认画布页序，已切换到按文件关系读取的文本。';
    }
  } catch {
    fallback = '画布加载失败，已切换到文本阅读。';
  }
  if (signal.aborted) {
    viewer.destroy();
    signal.throwIfAborted();
  }

  let queue = Promise.resolve();
  let disposed = false;
  return {
    ...pageIndex, fallback, documentName: file.name, documentId: crypto.randomUUID(),
    render(index: number, canvas: HTMLCanvasElement) {
      // The renderer is stateful. Serialize paints and never reuse a previous page's surface.
      const task = queue.then(async () => {
        if (disposed || !canvas.isConnected) return;
        await viewer.renderSlide(index, canvas);
      });
      queue = task.catch(() => {});
      return task;
    },
    close() {
      if (disposed) return;
      disposed = true;
      void queue.then(() => viewer.destroy());
    },
  };
}

export type Deck = Awaited<ReturnType<typeof openDeck>>;
