#!/usr/bin/env node
"use strict";
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

/**
 * Convert a multi-page PDF into a single PNG image by rasterizing all pages
 * with pdftoppm and concatenating with ImageMagick.
 * @param {string} inputPath Path to input PDF
 * @param {string} outputPath Path to output PNG
 */
async function pdfToPng(inputPath, outputPath) {
  let tmpDir;
  try {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf2png-'));
  } catch {
    tmpDir = fs.mkdtempSync(path.join(process.cwd(), 'pdf2png-'));
  }

  // Rasterize all pages to PNG using pdftoppm (Poppler)
  execFileSync('pdftoppm', ['-png', '-r', '200', inputPath, path.join(tmpDir, 'page')], { stdio: 'ignore' });

  const pages = fs.readdirSync(tmpDir)
    .filter(f => f.endsWith('.png'))
    .map(f => path.join(tmpDir, f));
  if (pages.length === 0) {
    throw new Error('No PNG pages generated from PDF');
  }

  if (pages.length === 1) {
    fs.copyFileSync(pages[0], outputPath);
  } else {
    // Append vertically via ImageMagick: use 'magick' if available, else 'convert'
    const useMagick = (() => {
      try { execFileSync('magick', ['-version'], { stdio: 'ignore' }); return true; }
      catch { return false; }
    })();
    const cmd = useMagick ? 'magick' : 'convert';
    const args = useMagick ? ['convert', ...pages, '-append', outputPath]
                             : [...pages, '-append', outputPath];
    execFileSync(cmd, args, { stdio: 'ignore' });
  }

  console.log(`Generated ${outputPath}`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

(async () => {
  const [,, input, output] = process.argv;
  if (!input) {
    console.error('Usage: pdf-to-png.js <input.pdf> [output.png]');
    process.exit(1);
  }
  const inp = path.resolve(input);
  const out = output
    ? path.resolve(output)
    : path.resolve(path.dirname(inp), path.basename(inp, path.extname(inp)) + '.png');
  try {
    await pdfToPng(inp, out);
  } catch (err) {
    console.error(err.message || err);
    process.exit(1);
  }
})();