import { Image } from 'npm:imagescript@4.6.0';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';

/** A small subset of DejaVu Sans Bold, embedded so stamping never depends on a runtime font file. */
const STAMP_FONT = Uint8Array.from(atob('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'), (c) => c.charCodeAt(0));
const NAVY = 0x123f6dff;
const WHITE = 0xffffffff;
const MAX_IMAGE_PIXELS = 40_000_000;

export interface StampedDocument {
  bytes: Uint8Array;
  extension: string;
  contentType: string;
}

function fitImageText(text: Image, maxWidth: number): Image {
  if (text.width > maxWidth) text.resize({ width: Math.max(1, maxWidth) });
  return text;
}

async function stampImage(input: Uint8Array, extension: string, date: string): Promise<StampedDocument> {
  const original = await Image.decode(input);
  if (original.width * original.height > MAX_IMAGE_PIXELS) throw new Error('document_too_large_to_stamp');

  const width = original.width;
  const pad = Math.max(8, Math.min(32, Math.round(width * 0.03)));
  const maxTextWidth = Math.max(1, width - pad * 2);
  const titleSize = Math.max(14, Math.min(42, Math.round(width / 26)));
  const dateSize = Math.max(11, Math.round(titleSize * 0.55));
  const title = fitImageText(await Image.renderText('VERIFIED BY GUZZL.PRO', {
    font: STAMP_FONT, size: titleSize, color: WHITE,
  }), maxTextWidth);
  const dateLine = fitImageText(await Image.renderText(`ON ${date}`, {
    font: STAMP_FONT, size: dateSize, color: WHITE,
  }), maxTextWidth);
  const gap = Math.max(4, Math.round(titleSize * 0.2));
  const barHeight = Math.max(72, Math.min(180, Math.round(width * 0.14)), title.height + gap + dateLine.height + pad * 2);
  const output = new Image(width, original.height + barHeight).fill(NAVY);
  // Add a new band above the original pixels instead of covering any of the document.
  output.composite(original, { x: 0, y: barHeight });
  const top = Math.max(4, Math.round((barHeight - title.height - gap - dateLine.height) / 2));
  output.composite(title, { x: pad, y: top });
  output.composite(dateLine, { x: pad, y: top + title.height + gap });

  if (extension === 'png') return { bytes: await output.encodePNG(), extension, contentType: 'image/png' };
  if (extension === 'webp') return { bytes: await output.encodeWebP({ quality: 92 }), extension, contentType: 'image/webp' };
  return { bytes: await output.encodeJPEG({ quality: 92 }), extension, contentType: 'image/jpeg' };
}

async function stampPdf(input: Uint8Array, date: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(input, { ignoreEncryption: true });
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const title = 'VERIFIED BY GUZZL.PRO';
  const dateLine = `ON ${date}`;
  for (const page of pdf.getPages()) {
    const { width, height } = page.getSize();
    const pad = Math.max(12, Math.min(32, width * 0.03));
    const maxTextWidth = Math.max(20, width - pad * 2);
    const baseTitleSize = Math.max(9, Math.min(22, width / 32));
    const titleSize = Math.max(7, Math.min(baseTitleSize, maxTextWidth / bold.widthOfTextAtSize(title, 1)));
    const dateSize = Math.max(8, Math.min(titleSize * 0.58, maxTextWidth / regular.widthOfTextAtSize(dateLine, 1)));
    const barHeight = Math.max(48, titleSize + dateSize + pad * 2 + 8);
    // Increasing the page height adds a clean band above the original page content.
    page.setSize(width, height + barHeight);
    page.drawRectangle({ x: 0, y: height, width, height: barHeight, color: rgb(0.07, 0.247, 0.427) });
    page.drawText(title, { x: pad, y: height + barHeight - pad - titleSize, size: titleSize, font: bold, color: rgb(1, 1, 1) });
    page.drawText(dateLine, { x: pad, y: height + Math.max(8, pad * 0.55), size: dateSize, font: regular, color: rgb(1, 1, 1) });
  }
  return pdf.save();
}

/** Stamp a private original into a new approved copy. Never mutates the input bytes. */
export async function stampDocument(input: Uint8Array, extension: string, date: string): Promise<StampedDocument> {
  const ext = extension.toLowerCase();
  if (ext === 'pdf') return { bytes: await stampPdf(input, date), extension: 'pdf', contentType: 'application/pdf' };
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) throw new Error('unsupported_document');
  return stampImage(input, ext, date);
}
