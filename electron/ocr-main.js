// OCR service running in the main process
// Uses tesseract.js (CJS compatible) and Electron's desktopCapturer

let ocrInterval = null;
let ocrEnabled = false;
let lastOcrWord = '';
let mainWindowRef = null;

function extractWordsNearCursor(words, cursorX, cursorY, displayBounds) {
  let closestWord = null;
  let closestDist = Infinity;

  for (const w of words) {
    const cx = (w.bbox.x0 + w.bbox.x1) / 2 + (displayBounds?.x || 0);
    const cy = (w.bbox.y0 + w.bbox.y1) / 2 + (displayBounds?.y || 0);
    const dist = Math.sqrt((cx - cursorX) ** 2 + (cy - cursorY) ** 2);

    if (dist < 200 && dist < closestDist && w.text.trim().length >= 2) {
      // Filter punctuation-only words
      if (/[a-zA-Z一-鿿0-9]/.test(w.text)) {
        closestWord = w.text.trim();
        closestDist = dist;
      }
    }
  }

  return closestWord;
}

async function runOcrCycle(desktopCapturer, screen) {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 },
    });

    const source = sources[0];
    if (!source || !source.thumbnail || source.thumbnail.isEmpty()) return null;

    const imgBuffer = source.thumbnail.toPNG();
    const cursorPos = screen.getCursorScreenPoint();
    const display = screen.getPrimaryDisplay();

    // Run OCR via tesseract.js (lazy-loaded CJS)
    const Tesseract = require('tesseract.js');
    const { data } = await Tesseract.recognize(imgBuffer, 'chi_sim+eng', {
      logger: () => {},
    });

    const words = data.words.map((w) => ({
      text: w.text.trim(),
      bbox: { x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 },
    }));

    const nearWord = extractWordsNearCursor(words, cursorPos.x, cursorPos.y, display.bounds);

    if (nearWord && nearWord !== lastOcrWord) {
      lastOcrWord = nearWord;
      return { word: nearWord, position: cursorPos };
    }
  } catch {
    // OCR cycle failed silently
  }

  return null;
}

function startOcrMain(desktopCapturer, screen, mainWindow) {
  if (ocrInterval) return;
  ocrEnabled = true;
  mainWindowRef = mainWindow;

  ocrInterval = setInterval(async () => {
    if (!ocrEnabled || !mainWindowRef || mainWindowRef.isDestroyed()) return;

    const result = await runOcrCycle(desktopCapturer, screen);
    if (result) {
      mainWindowRef.webContents.send('ocr-word', {
        text: result.word,
        position: result.position,
      });
    }
  }, 4000);
}

function stopOcrMain() {
  ocrEnabled = false;
  if (ocrInterval) {
    clearInterval(ocrInterval);
    ocrInterval = null;
  }
  lastOcrWord = '';
}

module.exports = { runOcrCycle, startOcrMain, stopOcrMain };
