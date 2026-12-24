export interface PracticeSheetPdfOptions {
  title: string;
  subtitle?: string;
  category?: string;
  languageLabel?: string;
  content: string;
  candidateName?: string;
  wordCount?: number;
  timeLimitLabel?: string;
}

interface PdfPageSpec {
  jpegBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const wrapped: string[] = [];

  for (const para of paragraphs) {
    if (para.trim() === '') {
      wrapped.push('');
      continue;
    }

    const words = para.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) wrapped.push(current);
        // Handle unusually long unbroken tokens
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > maxWidth) {
              if (chunk) wrapped.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }

    if (current) wrapped.push(current);
  }

  return wrapped;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildMinimalPdfFromJpegPages(pages: PdfPageSpec[]): Blob {
  // Minimal valid PDF 1.4 assembling high-DPI JPEG page images into standard A4 (595 x 842 pt)
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushStr = (str: string) => {
    pushBytes(encoder.encode(str));
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..n-1), base = 3 + i * 3:
  //   base + 0: Page object
  //   base + 1: Contents stream
  //   base + 2: Image XObject
  const offsets: number[] = [0]; // 1-indexed

  const pageObjIds = pages.map((_, idx) => 3 + idx * 3);

  // Obj 1: Catalog
  offsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets[2] = offset;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Count ${pages.length} /Kids [${pageObjIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] >>\nendobj\n`
  );

  // Page objects
  pages.forEach((page, idx) => {
    const pageId = 3 + idx * 3;
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    const imageName = `Im${idx + 1}`;

    // A4 points: 595 x 842
    const contentStream = `q\n595 0 0 842 0 0 cm\n/${imageName} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);

    // Page object
    offsets[pageId] = offset;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /${imageName} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    // Content stream object
    offsets[contentId] = offset;
    pushStr(`${contentId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream\nendobj\n');

    // Image XObject
    offsets[imageId] = offset;
    pushStr(
      `${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  });

  const xrefOffset = offset;
  const totalObjects = 2 + pages.length * 3;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i <= totalObjects; i += 1) {
    const offStr = String(offsets[i] ?? 0).padStart(10, '0');
    pushStr(`${offStr} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const blobParts: BlobPart[] = chunks.map((u8) => {
    const copy = new Uint8Array(u8.length);
    copy.set(u8);
    return copy.buffer;
  });
  return new Blob(blobParts, { type: 'application/pdf' });
}

function renderSheetPagesToJpeg(options: PracticeSheetPdfOptions): PdfPageSpec[] {
  const PAGE_W = 1240; // ~150 DPI A4
  const PAGE_H = 1754;
  const MARGIN_X = 92;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const LINE_H = 40;

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = PAGE_W;
  measureCanvas.height = PAGE_H;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Canvas 2D context unavailable');
  }

  mCtx.font = '25px "Noto Sans", "Noto Sans Bengali", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';
  const wrappedLines = wrapCanvasLines(mCtx, options.content || '', CONTENT_W - 68);

  // Split wrapped lines cleanly into A4 pages
  const FIRST_PAGE_START_Y = 328;
  const NEXT_PAGE_START_Y = 178;
  const FOOTER_RESERVE_Y = PAGE_H - 180;

  const pageLineGroups: string[][] = [];
  let cursor = 0;

  while (cursor < wrappedLines.length || pageLineGroups.length === 0) {
    const isFirst = pageLineGroups.length === 0;
    const startY = isFirst ? FIRST_PAGE_START_Y : NEXT_PAGE_START_Y;
    const maxLinesHere = Math.max(12, Math.floor((FOOTER_RESERVE_Y - startY) / LINE_H));
    const slice = wrappedLines.slice(cursor, cursor + maxLinesHere);
    pageLineGroups.push(slice);
    cursor += slice.length;
    if (cursor >= wrappedLines.length) break;
  }

  const wordCount =
    options.wordCount ??
    (options.content.trim() ? options.content.trim().split(/\s+/).filter(Boolean).length : 0);

  const renderedPages: PdfPageSpec[] = [];
  let globalLineNum = 1;

  pageLineGroups.forEach((linesOnPage, pageIndex) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Crisp white paper background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Subtle outer border
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, PAGE_W - 88, PAGE_H - 88);

    // Top accent bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(44, 44, PAGE_W - 88, 12);

    if (pageIndex === 0) {
      // Brand + sheet badge
      ctx.fillStyle = '#2563eb';
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('PRIMETYPIST PRACTICE SHEET', MARGIN_X, 112);

      if (options.languageLabel) {
        ctx.fillStyle = '#475569';
        ctx.font = '600 18px system-ui, -apple-system, sans-serif';
        const langW = ctx.measureText(options.languageLabel).width;
        ctx.fillText(options.languageLabel, PAGE_W - MARGIN_X - langW, 112);
      }

      // Title
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      const titleLines = wrapCanvasLines(ctx, options.title || 'Typing Practice Sheet', CONTENT_W).slice(0, 2);
      titleLines.forEach((tl, idx) => {
        ctx.fillText(tl, MARGIN_X, 158 + idx * 42);
      });

      const metaY = 158 + titleLines.length * 42 + 12;
      ctx.fillStyle = '#64748b';
      ctx.font = '20px system-ui, -apple-system, sans-serif';
      const metaParts = [
        options.category ? `Category: ${options.category}` : null,
        `Words: ${wordCount}`,
        options.timeLimitLabel ? `Target: ${options.timeLimitLabel}` : null,
        options.candidateName ? `Candidate: ${options.candidateName}` : null,
      ].filter(Boolean);
      ctx.fillText(metaParts.join('   •   '), MARGIN_X, metaY);

      // Divider rule
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, 286);
      ctx.lineTo(PAGE_W - MARGIN_X, 286);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(options.title || 'Typing Practice Sheet', MARGIN_X, 112);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, 134);
      ctx.lineTo(PAGE_W - MARGIN_X, 134);
      ctx.stroke();
    }

    // Passage body with line numbers
    const startY = pageIndex === 0 ? FIRST_PAGE_START_Y : NEXT_PAGE_START_Y;
    linesOnPage.forEach((line, i) => {
      const y = startY + i * LINE_H;

      // Subtle ruled guide line
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y + 12);
      ctx.lineTo(PAGE_W - MARGIN_X, y + 12);
      ctx.stroke();

      if (line !== '') {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(String(globalLineNum).padStart(2, '0'), MARGIN_X, y);
        globalLineNum += 1;
      }

      ctx.fillStyle = '#0f172a';
      ctx.font =
        '25px "Noto Sans", "Noto Sans Bengali", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';
      ctx.fillText(line, MARGIN_X + 54, y);
    });

    // Bottom practice scorecard box & footer
    const boxY = PAGE_H - 150;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, boxY, CONTENT_W, 64);

    ctx.fillStyle = '#334155';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('Date: ____________', MARGIN_X + 20, boxY + 39);
    ctx.fillText('WPM: ________', MARGIN_X + 280, boxY + 39);
    ctx.fillText('Accuracy: _______%', MARGIN_X + 490, boxY + 39);
    ctx.fillText('Errors: ______', MARGIN_X + 750, boxY + 39);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `PrimeTypist Practice Sheet  •  Page ${pageIndex + 1} of ${pageLineGroups.length}`,
      MARGIN_X,
      PAGE_H - 60
    );

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const base64 = dataUrl.split(',')[1] || '';
    renderedPages.push({
      jpegBytes: base64ToUint8Array(base64),
      pixelWidth: PAGE_W,
      pixelHeight: PAGE_H,
    });
  });

  return renderedPages;
}

export function downloadPracticeSheetPdf(options: PracticeSheetPdfOptions): void {
  const pages = renderSheetPagesToJpeg(options);
  const pdfBlob = buildMinimalPdfFromJpegPages(pages);
  const url = URL.createObjectURL(pdfBlob);

  const safeSlug = (options.title || 'primetypist-practice-sheet')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeSlug || 'primetypist-practice-sheet'}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 3000);
}
