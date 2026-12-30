import JSZip from 'jszip';

export interface ParsedSlide {
  id: string;
  path: string;
  plainText: string;
}

const relNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

async function xml(zip: JSZip, path: string) {
  const file = zip.file(path);
  if (!file) throw new Error(`课件缺少 ${path}`);
  const doc = new DOMParser().parseFromString(await file.async('text'), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error(`无法解析 ${path}`);
  return doc;
}

function textOfSlide(root: Document) {
  // Text runs inside a paragraph are contiguous. Paragraphs and hard breaks are not.
  const paragraphs = Array.from(root.getElementsByTagNameNS('*', 'p'));
  return paragraphs.map(p => Array.from(p.getElementsByTagName('*'))
    .map(node => node.localName === 'br' ? '\n' : node.localName === 't' ? node.textContent : '')
    .join('')).join('\n').trim();
}

export async function parsePPTX(file: File | ArrayBuffer, signal?: AbortSignal) {
  const buffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const pres = await xml(zip, 'ppt/presentation.xml');
  const relations = await xml(zip, 'ppt/_rels/presentation.xml.rels');
  const paths = new Map<string, string>();
  for (const rel of Array.from(relations.getElementsByTagNameNS('*', 'Relationship'))) {
    const target = rel.getAttribute('Target');
    const id = rel.getAttribute('Id');
    if (!id || !target || !rel.getAttribute('Type')?.endsWith('/slide')) continue;
    const path = new URL(target, 'https://deck.invalid/ppt/presentation.xml').pathname.slice(1);
    paths.set(id, decodeURIComponent(path));
  }

  const slides: ParsedSlide[] = [];
  // PowerPoint sections also contain sldId references. Only the presentation's own list defines order.
  const root = pres.documentElement;
  const list = Array.from(root.childNodes).find(node =>
    node.nodeType === 1 && (node as Element).localName === 'sldIdLst' &&
    (node as Element).namespaceURI === root.namespaceURI);
  if (!list) throw new Error('课件中没有幻灯片');
  for (const child of Array.from(list.childNodes)) {
    if (child.nodeType !== 1) continue;
    const item = child as Element;
    if (item.localName !== 'sldId' || item.namespaceURI !== root.namespaceURI) continue;
    signal?.throwIfAborted();
    const id = item.getAttributeNS(relNamespace, 'id') || item.getAttribute('r:id');
    const path = id && paths.get(id);
    if (!path || !id) throw new Error(`第 ${slides.length + 1} 页缺少对应关系`);
    slides.push({ id, path, plainText: textOfSlide(await xml(zip, path)) });
  }
  if (!slides.length) throw new Error('课件中没有幻灯片');
  return { slides, title: slides[0].plainText.split('\n')[0].trim().slice(0, 50) || '未命名PPT' };
}
