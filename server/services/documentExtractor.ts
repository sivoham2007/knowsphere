import path from 'node:path';
import mammoth from 'mammoth';

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface ExtractionResult {
  fileType: string;
  pageCount: number;
  pages: ExtractedPage[];
  fullText: string;
  ocrUsed: boolean;
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.png', '.jpg', '.jpeg']);
export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateUploadFile(filename: string, size: number): { valid: boolean; error?: string; ext: string } {
  const ext = path.extname(filename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported file type "${ext || 'unknown'}". Allowed formats: PDF, DOCX, TXT (or PNG/JPG for OCR).`,
      ext,
    };
  }
  if (size <= 0) {
    return { valid: false, error: 'Uploaded file is empty.', ext };
  }
  if (size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: 'File exceeds the 15 MB maximum upload limit.', ext };
  }
  return { valid: true, ext };
}

function paginatePlainText(rawText: string): ExtractedPage[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [{ pageNumber: 1, text: '' }];
  }

  // Respect explicit form feeds or "--- Page N ---" markers first
  if (normalized.includes('\f')) {
    return normalized
      .split('\f')
      .map((chunk, idx) => ({ pageNumber: idx + 1, text: chunk.trim() }))
      .filter((p) => p.text.length > 0);
  }

  const pageMarkerRegex = /(?:^|\n)---\s*Page\s+(\d+)\s*---\s*\n/gi;
  if (pageMarkerRegex.test(normalized)) {
    const parts = normalized.split(/(?:^|\n)---\s*Page\s+\d+\s*---\s*\n/gi).filter((s) => s.trim().length > 0);
    if (parts.length > 0) {
      return parts.map((text, idx) => ({ pageNumber: idx + 1, text: text.trim() }));
    }
  }

  // Deterministic line/character pagination (~2500 chars per page)
  const lines = normalized.split('\n');
  const pages: ExtractedPage[] = [];
  let current: string[] = [];
  let charCount = 0;

  for (const line of lines) {
    current.push(line);
    charCount += line.length + 1;
    if (charCount >= 2500) {
      pages.push({ pageNumber: pages.length + 1, text: current.join('\n').trim() });
      current = [];
      charCount = 0;
    }
  }
  if (current.length > 0) {
    pages.push({ pageNumber: pages.length + 1, text: current.join('\n').trim() });
  }

  return pages.length > 0 ? pages : [{ pageNumber: 1, text: normalized }];
}

async function runTesseractOcr(buffer: Buffer): Promise<string> {
  // OCR strictly converts raster pixel glyphs to raw plain text; zero NLP or semantic processing.
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const result = await worker.recognize(buffer);
    return result.data.text || '';
  } finally {
    await worker.terminate();
  }
}

export async function extractDocumentText(
  buffer: Buffer,
  filename: string,
  enableOcr = false
): Promise<ExtractionResult> {
  const ext = path.extname(filename).toLowerCase();

  if (ext === '.txt') {
    const text = buffer.toString('utf-8');
    const pages = paginatePlainText(text);
    return {
      fileType: 'TXT',
      pageCount: pages.length,
      pages,
      fullText: pages.map((p) => p.text).join('\n\n'),
      ocrUsed: false,
    };
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer });
    const pages = paginatePlainText(result.value || '');
    return {
      fileType: 'DOCX',
      pageCount: pages.length,
      pages,
      fullText: pages.map((p) => p.text).join('\n\n'),
      ocrUsed: false,
    };
  }

  if (ext === '.png' || ext === '.jpg' || ext === '.jpeg') {
    if (!enableOcr) {
      throw new Error('Image files require OCR mode to be enabled for text extraction.');
    }
    const ocrText = await runTesseractOcr(buffer);
    const pages = paginatePlainText(ocrText);
    return {
      fileType: ext.slice(1).toUpperCase(),
      pageCount: pages.length,
      pages,
      fullText: pages.map((p) => p.text).join('\n\n'),
      ocrUsed: true,
    };
  }

  if (ext === '.pdf') {
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const uint8 = new Uint8Array(buffer);
    const loadingTask = pdfjsLib.getDocument({ data: uint8, useSystemFonts: true });
    const pdfDoc = await loadingTask.promise;
    const pages: ExtractedPage[] = [];
    let ocrUsed = false;

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      const pageText = strings.join(' ').replace(/\s{2,}/g, ' ').trim();
      pages.push({ pageNumber: pageNum, text: pageText });
    }

    const totalChars = pages.reduce((sum, p) => sum + p.text.length, 0);
    if (totalChars < 25 && enableOcr) {
      // Optional OCR fallback indicator when PDF contains scanned raster streams without embedded text
      ocrUsed = true;
      const embeddedNote = pages
        .map((p) => p.text)
        .join(' ')
        .trim();
      if (!embeddedNote) {
        return {
          fileType: 'PDF',
          pageCount: pdfDoc.numPages,
          pages: [
            {
              pageNumber: 1,
              text: 'Scanned PDF detected without embedded text layer. Upload raster page images (PNG/JPG) with OCR enabled for direct Tesseract pixel extraction.',
            },
          ],
          fullText: '',
          ocrUsed: true,
        };
      }
    }

    return {
      fileType: 'PDF',
      pageCount: pdfDoc.numPages,
      pages,
      fullText: pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n'),
      ocrUsed,
    };
  }

  throw new Error(`Unsupported file extension: ${ext}`);
}
