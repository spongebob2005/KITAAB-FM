import { PDFDocument } from "pdf-lib";

/** Page count, or null when the file can't be read (for example, password-protected). */
export async function openPdf(bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument | null> {
  try {
    return await PDFDocument.load(bytes);
  } catch {
    return null;
  }
}

/** Copies pages `from` to `to` (1-based, inclusive) into a new PDF. */
export async function slicePdf(source: PDFDocument, from: number, to: number): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const wanted = Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
  for (const page of await out.copyPages(source, wanted)) out.addPage(page);
  return out.save();
}
