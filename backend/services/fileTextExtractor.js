const fs = require('fs');
const pdfParse = require('pdf-parse');

/**
 * Reads a .txt file from disk and returns its contents.
 */
async function extractFromTxt(filePath) {
  return fs.readFileSync(filePath, 'utf-8');
}

/**
 * Extracts plain text from a PDF using pdf-parse. Works well for
 * typed/digital PDFs. Scanned/handwritten PDFs may return little or no
 * text — in that case the caller should fall back to treating it like
 * an image (not handled automatically here to keep this function simple).
 */
async function extractFromPdf(filePath) {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data.text || '';
}

/**
 * Reads a file and converts it to a base64 data URL for sending to a
 * vision model.
 */
function fileToBase64DataUrl(filePath, mimetype) {
  const buffer = fs.readFileSync(filePath);
  const base64 = buffer.toString('base64');
  return `data:${mimetype};base64,${base64}`;
}

module.exports = { extractFromTxt, extractFromPdf, fileToBase64DataUrl };
