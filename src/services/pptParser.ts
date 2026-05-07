import JSZip from 'jszip';

export interface SlideTextElement {
  text: string;
  left: number;
  top: number;
  width: number;
  height: number;
  fontSize?: number;
  bold?: boolean;
}

export interface ParsedSlide {
  index: number;
  elements: SlideTextElement[];
  plainText: string;
}

export interface ParsedPPT {
  slides: ParsedSlide[];
  title: string;
}

function extractDimension(xmlStr: string, attr: string): number {
  const regex = new RegExp(`${attr}\\s*=\\s*"([^"]+)"`, 'i');
  const match = xmlStr.match(regex);
  return match ? parseInt(match[1]) || 9144000 : 9144000;
}

function extractTextElements(slideXml: string): SlideTextElement[] {
  const elements: SlideTextElement[] = [];

  // Extract all shape text
  const shapeRegex = /<p:sp[^>]*>[\s\S]*?<\/p:sp>/g;
  let shapeMatch;
  while ((shapeMatch = shapeRegex.exec(slideXml)) !== null) {
    const shapeXml = shapeMatch[0];

    // Get text content
    const texts: string[] = [];
    const textRegex = /<a:t[^>]*>([^<]+)<\/a:t>/g;
    let textMatch;
    while ((textMatch = textRegex.exec(shapeXml)) !== null) {
      texts.push(textMatch[1]);
    }

    if (texts.length === 0) continue;
    const text = texts.join('');

    // Get position
    let left = 0, top = 0, width = 500, height = 20;
    const offMatch = shapeXml.match(/<a:off\s+x="(\d+)"\s+y="(\d+)"/);
    const extMatch = shapeXml.match(/<a:ext\s+cx="(\d+)"\s+cy="(\d+)"/);
    if (offMatch) {
      left = parseInt(offMatch[1]);
      top = parseInt(offMatch[2]);
    }
    if (extMatch) {
      width = parseInt(extMatch[1]);
      height = parseInt(extMatch[2]);
    }

    elements.push({ text, left, top, width, height });
  }

  // Sort by position (top to bottom, left to right)
  elements.sort((a, b) => a.top - b.top || a.left - b.left);

  return elements;
}

export async function parsePPTX(file: File | ArrayBuffer): Promise<ParsedPPT> {
  // Convert File to ArrayBuffer first to avoid JSZip's FileReader path,
  // which can fail in Electron when pptxviewjs shadows the global FileReader.
  const data = file instanceof File ? await file.arrayBuffer() : file;
  const zip = await JSZip.loadAsync(data);

  // Get slide ordering
  let slideOrder: number[] = [];
  const presXml = zip.files['ppt/presentation.xml'];
  if (presXml) {
    const xmlStr = await presXml.async('text');
    const slideRefRegex = /r:id="rId(\d+)"/g;
    const matches: { id: number; order: number }[] = [];
    let m;
    // Get the slide list from the presentation
    const sldIdRegex = /<p:sldId[^>]+r:id="([^"]+)"[^>]*>/g;
    let idx = 0;
    while ((m = sldIdRegex.exec(xmlStr)) !== null) {
      idx++;
    }
    // Just get all slides in order
    slideOrder = [];
    for (let i = 0; i < 200; i++) {
      if (zip.files[`ppt/slides/slide${i + 1}.xml`]) {
        slideOrder.push(i + 1);
      }
    }
  }

  // Extract all slides
  const slides: ParsedSlide[] = [];
  for (const index of slideOrder.length > 0 ? slideOrder : [1]) {
    const slidePath = `ppt/slides/slide${index}.xml`;
    if (!zip.files[slidePath]) continue;

    const xmlStr = await zip.files[slidePath].async('text');
    const elements = extractTextElements(xmlStr);
    const plainText = elements.map((e) => e.text).join(' ');

    slides.push({ index, elements, plainText });
  }

  // Get title
  let title = '未命名PPT';
  if (zip.files['ppt/presentation.xml']) {
    const presStr = await zip.files['ppt/presentation.xml'].async('text');
    const titleMatch = presStr.match(/<p:presentation[^>]*>([\s\S]*)<\/p:presentation>/);
    // Try to extract from the first slide's title
    if (slides.length > 0 && slides[0].plainText.trim()) {
      title = slides[0].plainText.trim().split('\n')[0].substring(0, 50);
    }
  }

  return { slides, title };
}
