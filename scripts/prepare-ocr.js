const fs = require('node:fs');
const path = require('node:path');

const target = path.resolve(__dirname, '../dist/ocr');
fs.mkdirSync(target, { recursive: true });
for (const code of ['chi_sim', 'eng']) {
  const name = code + '.traineddata.gz';
  const source = require.resolve('@tesseract.js-data/' + code + '/4.0.0_best_int/' + name);
  const data = require('node:zlib').gunzipSync(fs.readFileSync(source));
  fs.writeFileSync(path.join(target, code + '.traineddata'), data);
}
