import JSZip from 'jszip';

export const entry = {
  id: 'old-id', term: 'Alpha', course: 'Saved', definition: 'original', context: '',
  createdAt: '2025-01-01 10:00', timesReviewed: 8, quizCorrect: 7, quizWrong: 2,
};
export const legacy = {
  dictionary: [entry], totalXP: 80, unlockedSkins: ['default', 'red'], activeSkin: 'red',
  courses: ['Saved'], sessions: [], clipboardMode: true,
  quizHistory: [{ id: 'q0', question: 'Old', termId: '', options: ['A', 'B', 'C', 'D'],
    userAnswer: 1, correctAnswer: 0, date: '2025-01-01' }],
};

const ppt = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
export const labels = ['Alpha Beta', 'Gamma Delta', 'Echo Foxtrot'];

export async function deck(texts = labels, order = texts.map((_, i) => i + 1)) {
  const zip = new JSZip();
  const xml = (name: string, body: string) => zip.file(name, '<?xml version="1.0" encoding="UTF-8"?>' + body);
  xml('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
    ${texts.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}
  </Types>`);
  xml('_rels/.rels', `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="ppt/presentation.xml"/></Relationships>`);
  xml('ppt/presentation.xml', `<p:presentation xmlns:p="${ppt}" xmlns:r="${rel}"><p:sldIdLst>${order.map(n =>
    `<p:sldId id="${255+n}" r:id="rId${n}"/>`).join('')}</p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/></p:presentation>`);
  xml('ppt/_rels/presentation.xml.rels', `<Relationships xmlns="${pkg}">${texts.map((_, i) =>
    `<Relationship Id="rId${i+1}" Type="${rel}/slide" Target="slides/slide${i+1}.xml"/>`).join('')}</Relationships>`);
  texts.forEach((text, i) => {
    const paragraphs = text.split('\n').map(s => `<a:p><a:r><a:rPr sz="2400"/><a:t>${s.replaceAll('&','&amp;').replaceAll('<','&lt;')}</a:t></a:r></a:p>`).join('');
    xml(`ppt/slides/slide${i+1}.xml`, `<p:sld xmlns:p="${ppt}" xmlns:a="${drawing}"><p:cSld><p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Label"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="5486400" cy="1828800"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs}</p:txBody></p:sp></p:spTree></p:cSld></p:sld>`);
  });
  return zip.generateAsync({ type: 'arraybuffer' });
}
