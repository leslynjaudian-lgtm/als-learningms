import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';
import AdmZip from 'adm-zip';
import mammoth from 'mammoth';
import PDFDocument from 'pdfkit';

const execFileAsync = promisify(execFile);

export const UNSUPPORTED_FORMAT_ERROR = 'Unsupported file format. Please upload a PDF or DOCX file.';
export const CONVERSION_FAILED_ERROR = 'Unable to process the learning module. Please try uploading the file again.';

const ALLOWED_MODULE_EXTS = new Set(['.pdf', '.docx']);
const ALLOWED_PDF_MIMES = new Set(['application/pdf', 'application/x-pdf']);
const ALLOWED_DOCX_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
]);

/**
 * Validates that a file on disk is a genuine, non-empty, unencrypted PDF or DOCX.
 * Rejects spoofed extensions, corrupted files, legacy .doc, images, and password-protected files.
 */
export function validateModuleDocumentFile(filePath, originalName = '', mimeType = '') {
  if (!filePath || !fs.existsSync(filePath)) {
    return { valid: false, error: CONVERSION_FAILED_ERROR };
  }

  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size === 0) {
    return { valid: false, error: CONVERSION_FAILED_ERROR };
  }

  const ext = path.extname(originalName || filePath).toLowerCase();
  if (!ALLOWED_MODULE_EXTS.has(ext)) {
    return { valid: false, error: UNSUPPORTED_FORMAT_ERROR };
  }

  const normalizedMime = String(mimeType || '').toLowerCase().split(';')[0].trim();

  if (ext === '.pdf') {
    if (normalizedMime && !ALLOWED_PDF_MIMES.has(normalizedMime) && normalizedMime !== 'application/octet-stream') {
      return { valid: false, error: UNSUPPORTED_FORMAT_ERROR };
    }

    const fd = fs.openSync(filePath, 'r');
    const headLen = Math.min(stat.size, 1024);
    const headBuf = Buffer.alloc(headLen);
    fs.readSync(fd, headBuf, 0, headLen, 0);
    fs.closeSync(fd);

    const headAscii = headBuf.toString('latin1');
    const pdfSigIdx = headAscii.indexOf('%PDF-');
    if (pdfSigIdx === -1 || pdfSigIdx > 1024) {
      return { valid: false, error: UNSUPPORTED_FORMAT_ERROR };
    }

    // Check basic structural markers and reject encrypted/password-protected PDFs
    const tailLen = Math.min(stat.size, 65536);
    const tailBuf = Buffer.alloc(tailLen);
    const fd2 = fs.openSync(filePath, 'r');
    fs.readSync(fd2, tailBuf, 0, tailLen, Math.max(0, stat.size - tailLen));
    fs.closeSync(fd2);
    const tailText = tailBuf.toString('latin1');

    if (!tailText.includes('%%EOF') && !headAscii.includes('obj') && !tailText.includes('endobj')) {
      return { valid: false, error: CONVERSION_FAILED_ERROR };
    }
    if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(tailText) || /\/Encrypt\s*<</.test(tailText)) {
      return {
        valid: false,
        error: 'Password-protected PDF files are not supported. Please upload an unlocked PDF file.',
      };
    }

    return { valid: true, fileType: 'PDF', ext: '.pdf' };
  }

  // .docx validation
  if (normalizedMime && !ALLOWED_DOCX_MIMES.has(normalizedMime)) {
    return { valid: false, error: UNSUPPORTED_FORMAT_ERROR };
  }

  // Must start with ZIP local file header PK\x03\x04
  const fd = fs.openSync(filePath, 'r');
  const magic = Buffer.alloc(4);
  const readCount = fs.readSync(fd, magic, 0, 4, 0);
  fs.closeSync(fd);

  // Check for OLE2 compound document (legacy .doc or encrypted OOXML wrapper: D0 CF 11 E0)
  if (readCount >= 4 && magic[0] === 0xd0 && magic[1] === 0xcf && magic[2] === 0x11 && magic[3] === 0xe0) {
    return {
      valid: false,
      error: 'Password-protected or legacy Word files are not supported. Please upload an unlocked DOCX file.',
    };
  }

  if (readCount < 4 || magic[0] !== 0x50 || magic[1] !== 0x4b || magic[2] !== 0x03 || magic[3] !== 0x04) {
    return { valid: false, error: UNSUPPORTED_FORMAT_ERROR };
  }

  try {
    const zip = new AdmZip(filePath);
    const entryNames = new Set(zip.getEntries().map((e) => e.entryName));
    if (entryNames.has('EncryptionInfo') || entryNames.has('EncryptedPackage')) {
      return {
        valid: false,
        error: 'Password-protected DOCX files are not supported. Please upload an unlocked DOCX file.',
      };
    }
    if (!entryNames.has('[Content_Types].xml') || !entryNames.has('word/document.xml')) {
      return { valid: false, error: UNSUPPORTED_FORMAT_ERROR };
    }
    // Ensure word/document.xml is readable and non-empty
    const docXml = zip.readAsText('word/document.xml');
    if (!docXml || !docXml.includes('<w:document')) {
      return { valid: false, error: CONVERSION_FAILED_ERROR };
    }
  } catch {
    return { valid: false, error: CONVERSION_FAILED_ERROR };
  }

  return { valid: true, fileType: 'DOCX', ext: '.docx' };
}

async function findLibreOfficeBinary() {
  const candidates = [
    process.env.LIBREOFFICE_PATH,
    'soffice',
    'libreoffice',
    '/usr/bin/soffice',
    '/usr/bin/libreoffice',
    '/usr/local/bin/soffice',
    'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
    'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      if (path.isAbsolute(bin) && !fs.existsSync(bin)) continue;
      await execFileAsync(bin, ['--version'], { timeout: 5000 });
      return bin;
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function convertWithLibreOffice(sofficeBin, inputDocxPath, outputPdfPath, timeoutMs) {
  const tempOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'als-lo-'));
  try {
    await execFileAsync(
      sofficeBin,
      ['--headless', '--norestore', '--nolockcheck', '--convert-to', 'pdf', '--outdir', tempOutDir, inputDocxPath],
      { timeout: timeoutMs }
    );
    const expectedName = `${path.basename(inputDocxPath, path.extname(inputDocxPath))}.pdf`;
    const generatedPath = path.join(tempOutDir, expectedName);
    if (!fs.existsSync(generatedPath)) {
      throw new Error('LibreOffice did not produce a PDF output.');
    }
    fs.copyFileSync(generatedPath, outputPdfPath);
  } finally {
    try {
      fs.rmSync(tempOutDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripTags(html) {
  return decodeHtmlEntities(String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

/**
 * Extracts plain text from DOCX header/footer XML parts if present.
 */
function extractDocxHeadersAndFooters(docxPath) {
  const headers = [];
  const footers = [];
  try {
    const zip = new AdmZip(docxPath);
    for (const entry of zip.getEntries()) {
      if (/^word\/header\d*\.xml$/i.test(entry.entryName)) {
        const xml = zip.readAsText(entry);
        const texts = [...xml.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => decodeHtmlEntities(m[1]));
        const joined = texts.join(' ').replace(/\s+/g, ' ').trim();
        if (joined) headers.push(joined);
      } else if (/^word\/footer\d*\.xml$/i.test(entry.entryName)) {
        const xml = zip.readAsText(entry);
        const texts = [...xml.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => decodeHtmlEntities(m[1]));
        const joined = texts.join(' ').replace(/\s+/g, ' ').trim();
        if (joined) footers.push(joined);
      }
    }
  } catch {
    // ignore header/footer extraction errors
  }
  return {
    headerText: headers.join(' | ').slice(0, 140),
    footerText: footers.join(' | ').slice(0, 140),
  };
}

/**
 * Normalizes characters not in WinAnsi so Helvetica in PDFKit renders cleanly without garbled glyphs.
 */
function sanitizePdfText(text) {
  if (!text) return '';
  return String(text)
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\u2022/g, '*')
    .replace(/[\r\t]+/g, ' ');
}

function extractInlineSegments(html) {
  const segments = [];
  const tokenRegex = /(<\/?(?:strong|b|em|i|u|s|del|sup|sub|br)\b[^>]*>|<img\b[^>]*>)/gi;
  let bold = false;
  let italic = false;
  let underline = false;
  let lastIdx = 0;

  let match;
  while ((match = tokenRegex.exec(html)) !== null) {
    if (match.index > lastIdx) {
      const rawText = decodeHtmlEntities(html.slice(lastIdx, match.index).replace(/<[^>]+>/g, ''));
      if (rawText) {
        segments.push({ type: 'text', text: sanitizePdfText(rawText), bold, italic, underline });
      }
    }
    const tag = match[1].toLowerCase();
    if (tag.startsWith('<strong') || tag.startsWith('<b ') || tag === '<b>') bold = true;
    else if (tag === '</strong>' || tag === '</b>') bold = false;
    else if (tag.startsWith('<em') || tag.startsWith('<i ') || tag === '<i>') italic = true;
    else if (tag === '</em>' || tag === '</i>') italic = false;
    else if (tag.startsWith('<u')) underline = true;
    else if (tag === '</u>') underline = false;
    else if (tag.startsWith('<br')) segments.push({ type: 'text', text: '\n', bold, italic, underline });
    else if (tag.startsWith('<img')) {
      const srcMatch = match[1].match(/src=["']([^"']+)["']/i);
      if (srcMatch && srcMatch[1]) {
        segments.push({ type: 'image', src: srcMatch[1] });
      }
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < html.length) {
    const rawText = decodeHtmlEntities(html.slice(lastIdx).replace(/<[^>]+>/g, ''));
    if (rawText) {
      segments.push({ type: 'text', text: sanitizePdfText(rawText), bold, italic, underline });
    }
  }
  return segments;
}

function parseTableHtml(tableHtml) {
  const rows = [];
  const rowMatches = tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi);
  for (const rm of rowMatches) {
    const cells = [];
    const cellMatches = rm[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi);
    for (const cm of cellMatches) {
      cells.push({
        isHeader: cm[1].toLowerCase() === 'th',
        text: sanitizePdfText(stripTags(cm[2])),
      });
    }
    if (cells.length > 0) rows.push(cells);
  }
  return rows;
}

function parseListHtml(listHtml, ordered = false, depth = 0) {
  const items = [];
  const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
  let index = 1;
  let match;
  while ((match = liRegex.exec(listHtml)) !== null) {
    const prefix = ordered ? `${index}. ` : '• ';
    const inner = match[1].replace(/<(ul|ol)\b[\s\S]*?<\/\1>/gi, '');
    const segments = extractInlineSegments(inner);
    items.push({ prefix, depth, segments });
    index += 1;
  }
  return items;
}

function parseHtmlBlocks(html) {
  const blocks = [];
  const blockRegex = /<(h[1-6]|p|table|ul|ol|blockquote)\b[^>]*>[\s\S]*?<\/\1>/gi;
  let match;
  while ((match = blockRegex.exec(html)) !== null) {
    const full = match[0];
    const tag = match[1].toLowerCase();
    if (full.includes('[[ALS_PAGE_BREAK]]')) {
      blocks.push({ type: 'pageBreak' });
      continue;
    }
    if (tag.startsWith('h')) {
      const level = parseInt(tag[1], 10);
      const text = sanitizePdfText(stripTags(full));
      if (text) blocks.push({ type: 'heading', level, text });
    } else if (tag === 'p' || tag === 'blockquote') {
      const inner = full.replace(/^<[^>]+>/, '').replace(/<\/[^>]+>$/, '');
      const segments = extractInlineSegments(inner);
      if (segments.length > 0) blocks.push({ type: 'paragraph', segments, isQuote: tag === 'blockquote' });
    } else if (tag === 'table') {
      const rows = parseTableHtml(full);
      if (rows.length > 0) blocks.push({ type: 'table', rows });
    } else if (tag === 'ul' || tag === 'ol') {
      const items = parseListHtml(full, tag === 'ol', 0);
      if (items.length > 0) blocks.push({ type: 'list', items });
    }
  }
  return blocks;
}

function pickFont(bold, italic) {
  if (bold && italic) return 'Helvetica-BoldOblique';
  if (bold) return 'Helvetica-Bold';
  if (italic) return 'Helvetica-Oblique';
  return 'Helvetica';
}

function renderDataUriImage(doc, dataUri, maxWidth, maxHeight) {
  const match = dataUri.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return;
  const imgType = match[1].toLowerCase();
  if (imgType !== 'png' && imgType !== 'jpeg' && imgType !== 'jpg') return;
  try {
    const buf = Buffer.from(match[2], 'base64');
    const imgObj = doc.openImage(buf);
    if (!imgObj || !imgObj.width || !imgObj.height) return;
    const scale = Math.min(1, maxWidth / imgObj.width, maxHeight / imgObj.height);
    const drawW = Math.max(24, imgObj.width * scale);
    const drawH = Math.max(24, imgObj.height * scale);
    if (doc.y + drawH > doc.page.height - doc.page.margins.bottom) {
      doc.addPage();
    }
    doc.image(imgObj, doc.x, doc.y, { width: drawW, height: drawH });
    doc.y += drawH + 10;
  } catch {
    // skip unsupported or malformed embedded image
  }
}

async function convertWithMammothAndPdfKit(inputDocxPath, outputPdfPath) {
  // Pre-extract explicit page breaks via mammoth transformDocument
  const result = await mammoth.convertToHtml(
    { path: inputDocxPath },
    {
      convertImage: mammoth.images.imgElement((image) =>
        image.read('base64').then((imageBuffer) => ({
          src: `data:${image.contentType};base64,${imageBuffer}`,
        }))
      ),
      transformDocument: mammoth.transforms.paragraph((paragraph) => {
        const hasPageBreak =
          Array.isArray(paragraph.children) &&
          paragraph.children.some((c) => c.type === 'break' && c.breakType === 'page');
        if (hasPageBreak) {
          return {
            ...paragraph,
            children: [
              ...(paragraph.children || []),
              { type: 'text', value: ' [[ALS_PAGE_BREAK]] ' },
            ],
          };
        }
        return paragraph;
      }),
    }
  );

  const { headerText, footerText } = extractDocxHeadersAndFooters(inputDocxPath);
  const blocks = parseHtmlBlocks(result.value || '');

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 54, bottom: 54, left: 54, right: 54 },
      bufferPages: true,
      info: {
        Title: path.basename(inputDocxPath, path.extname(inputDocxPath)),
        Creator: 'ALS LMS Document Processor',
      },
    });

    const outStream = fs.createWriteStream(outputPdfPath);
    outStream.on('finish', resolve);
    outStream.on('error', reject);
    doc.on('error', reject);
    doc.pipe(outStream);

    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const maxImgHeight = doc.page.height - doc.page.margins.top - doc.page.margins.bottom - 20;

    if (blocks.length === 0) {
      doc.font('Helvetica').fontSize(11).fillColor('#1e293b').text(' ');
    }

    for (const block of blocks) {
      if (block.type === 'pageBreak') {
        doc.addPage();
        continue;
      }

      if (block.type === 'heading') {
        const sizes = { 1: 20, 2: 16, 3: 14, 4: 12.5, 5: 11.5, 6: 11 };
        const fontSize = sizes[block.level] || 13;
        if (doc.y + fontSize * 2 > doc.page.height - doc.page.margins.bottom) {
          doc.addPage();
        }
        doc.moveDown(0.35);
        doc
          .font('Helvetica-Bold')
          .fontSize(fontSize)
          .fillColor('#0f172a')
          .text(block.text, { width: contentWidth, align: 'left' });
        doc.moveDown(0.3);
        continue;
      }

      if (block.type === 'paragraph') {
        const textSegments = block.segments.filter((s) => s.type === 'text');
        const imgSegments = block.segments.filter((s) => s.type === 'image');

        if (textSegments.length > 0) {
          const startX = block.isQuote ? doc.page.margins.left + 14 : doc.page.margins.left;
          const availW = block.isQuote ? contentWidth - 14 : contentWidth;
          doc.fillColor('#1e293b').fontSize(11);
          textSegments.forEach((seg, idx) => {
            const isLast = idx === textSegments.length - 1;
            doc
              .font(pickFont(seg.bold, seg.italic))
              .text(seg.text, idx === 0 ? startX : undefined, undefined, {
                width: availW,
                continued: !isLast,
                underline: Boolean(seg.underline),
                lineGap: 2,
              });
          });
          doc.moveDown(0.45);
        }

        for (const imgSeg of imgSegments) {
          renderDataUriImage(doc, imgSeg.src, contentWidth, maxImgHeight);
        }
        continue;
      }

      if (block.type === 'list') {
        for (const item of block.items) {
          const indent = 16 + (item.depth || 0) * 14;
          const itemX = doc.page.margins.left + indent;
          const itemW = contentWidth - indent;
          const textSegs = item.segments.filter((s) => s.type === 'text');
          const combined = textSegs.map((s) => s.text).join('').trim();
          if (combined) {
            if (doc.y + 18 > doc.page.height - doc.page.margins.bottom) {
              doc.addPage();
            }
            doc
              .font('Helvetica')
              .fontSize(11)
              .fillColor('#1e293b')
              .text(sanitizePdfText(item.prefix) + combined, itemX, doc.y, {
                width: itemW,
                lineGap: 2,
              });
            doc.moveDown(0.2);
          }
          for (const imgSeg of item.segments.filter((s) => s.type === 'image')) {
            renderDataUriImage(doc, imgSeg.src, itemW, maxImgHeight);
          }
        }
        doc.moveDown(0.3);
        continue;
      }

      if (block.type === 'table') {
        const maxCols = Math.max(...block.rows.map((r) => r.length));
        if (maxCols <= 0) continue;
        const colW = contentWidth / maxCols;
        for (let rIdx = 0; rIdx < block.rows.length; rIdx += 1) {
          const row = block.rows[rIdx];
          let maxCellH = 20;
          for (let cIdx = 0; cIdx < row.length; cIdx += 1) {
            const cell = row[cIdx];
            doc.font(cell.isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(10);
            const h = doc.heightOfString(cell.text || ' ', { width: colW - 10 }) + 10;
            if (h > maxCellH) maxCellH = h;
          }
          if (doc.y + maxCellH > doc.page.height - doc.page.margins.bottom) {
            doc.addPage();
          }
          const rowY = doc.y;
          for (let cIdx = 0; cIdx < maxCols; cIdx += 1) {
            const cell = row[cIdx] || { isHeader: false, text: '' };
            const cellX = doc.page.margins.left + cIdx * colW;
            if (cell.isHeader) {
              doc.save().rect(cellX, rowY, colW, maxCellH).fill('#f1f5f9').restore();
            }
            doc.save().rect(cellX, rowY, colW, maxCellH).strokeColor('#cbd5e1').lineWidth(0.75).stroke().restore();
            doc
              .font(cell.isHeader ? 'Helvetica-Bold' : 'Helvetica')
              .fontSize(10)
              .fillColor('#0f172a')
              .text(cell.text || '', cellX + 5, rowY + 5, { width: colW - 10 });
          }
          doc.y = rowY + maxCellH;
        }
        doc.moveDown(0.5);
      }
    }

    // Apply headers/footers across all buffered pages
    if (headerText || footerText) {
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i += 1) {
        doc.switchToPage(range.start + i);
        if (headerText) {
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor('#64748b')
            .text(sanitizePdfText(headerText), doc.page.margins.left, 24, {
              width: contentWidth,
              align: 'right',
            });
        }
        if (footerText) {
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor('#64748b')
            .text(sanitizePdfText(footerText), doc.page.margins.left, doc.page.height - 34, {
              width: contentWidth,
              align: 'center',
            });
        }
      }
    }

    doc.end();
  });
}

/**
 * Converts a validated DOCX file to a readable PDF with selectable text.
 * Uses LibreOffice when available on the host, falling back to pure-JS Mammoth + PDFKit.
 */
export async function convertDocxToPdf(inputDocxPath, outputPdfPath, { timeoutMs = 45000 } = {}) {
  const sofficeBin = await findLibreOfficeBinary();
  if (sofficeBin) {
    try {
      await convertWithLibreOffice(sofficeBin, inputDocxPath, outputPdfPath, timeoutMs);
      if (fs.existsSync(outputPdfPath) && fs.statSync(outputPdfPath).size > 100) {
        return { engine: 'libreoffice' };
      }
    } catch (loErr) {
      console.warn('[DocumentConverter] LibreOffice conversion failed, using Mammoth+PDFKit fallback:', loErr.message);
    }
  }

  await convertWithMammothAndPdfKit(inputDocxPath, outputPdfPath);
  const check = validateModuleDocumentFile(outputPdfPath, 'converted.pdf', 'application/pdf');
  if (!check.valid) {
    throw new Error('Converted PDF failed validation.');
  }
  return { engine: 'mammoth-pdfkit' };
}
