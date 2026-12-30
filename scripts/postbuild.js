const fs = require('fs');
const path = require('path');

const htmlPath = path.resolve(__dirname, '../dist/index.html');
const html = fs.readFileSync(htmlPath, 'utf-8');
// Remove crossorigin as boolean attribute (Vite 6) or key=value form
fs.writeFileSync(htmlPath, html.replace(/\s*crossorigin(?:=\s*"[^"]*")?/g, ''));

require('./prepare-ocr');
