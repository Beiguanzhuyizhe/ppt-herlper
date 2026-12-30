const path = require('path');

function nearestWord(words, cursor, bounds, size) {
  if (!size.width || !size.height) return '';
  let best = '', distance = 200;
  for (const { text, bbox } of words) {
    const x = bounds.x + (bbox.x0 + bbox.x1) * bounds.width / (2 * size.width);
    const y = bounds.y + (bbox.y0 + bbox.y1) * bounds.height / (2 * size.height);
    const delta = Math.hypot(x - cursor.x, y - cursor.y);
    if (delta < distance && text.trim().length >= 2 && /[\p{L}\p{N}]/u.test(text)) {
      best = text.trim();
      distance = delta;
    }
  }
  return best;
}

async function recognize(image) {
  const { createWorker } = require('tesseract.js');
  // In Electron v5 treats langPath as a URL. Supply unpacked local files via its read-only cache.
  const cachePath = path.resolve(__dirname, '../dist/ocr').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
  for (const code of ['chi_sim', 'eng']) {
    await require('fs').promises.access(path.join(cachePath, code + '.traineddata'));
  }
  // v5 forwards initialization errors through errorHandler before a worker is returned.
  const worker = await new Promise((resolve, reject) => {
    createWorker('chi_sim+eng', 1, {
      cacheMethod: 'readOnly', cachePath, errorHandler: reject,
    }).then(resolve, reject);
  });
  try {
    return (await worker.recognize(image)).data.words;
  } finally {
    await worker.terminate();
  }
}

function ocrSource({ desktopCapturer, screen }, identify = recognize) {
  let epoch = 0;
  return {
    delay: 4000,
    error: 'OCR 无法读取显示器或识别文字，已停止。请检查屏幕权限及语言文件。',
    stop() { epoch++; },
    async read() {
      const token = epoch;
      const position = screen.getCursorScreenPoint();
      const { id, bounds } = screen.getDisplayNearestPoint(position);
      const sources = await desktopCapturer.getSources({
        types: ['screen'], thumbnailSize: { width: bounds.width, height: bounds.height },
      });
      if (token !== epoch) return;
      const source = sources.find(item => item.display_id === String(id)) ??
        (sources.length === 1 && !sources[0].display_id ? sources[0] : undefined);
      if (!source || source.thumbnail.isEmpty()) throw new Error('Display unavailable');
      const size = source.thumbnail.getSize();
      const words = await identify(source.thumbnail.toPNG());
      if (token !== epoch) return;
      return { text: nearestWord(words, position, bounds, size), position };
    },
  };
}
module.exports = { nearestWord, recognize, ocrSource };
