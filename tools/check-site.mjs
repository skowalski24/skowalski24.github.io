#!/usr/bin/env node
/** Dependency-free checks for the authored static site. Run: node tools/check-site.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const retiredPages = new Set(['portfolio-trailflip.html', 'portfolio-emberrun.html']);
const excludedDirectories = new Set(['_archive', 'assets', 'tools', 'node_modules', 'dist', 'build']);
const errors = [];
const documents = new Map();
const media = new Map();
const motionPairs = new Map();
const counts = { pages: 0, references: 0, images: 0, motions: 0 };

if (process.argv.includes('--help')) {
  console.log('Usage: node tools/check-site.mjs\nChecks active HTML, local references and fragments, page landmarks, image accessibility/dimensions, and GIF/poster pairs.\nExternal URLs are not fetched. Retired project pages are excluded, but links to them fail.');
  process.exit(0);
}

const relative = file => path.relative(root, file).split(path.sep).join('/');
const insideRoot = file => {
  const rel = path.relative(root, file);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
};
const report = (file, line, message) => errors.push(`${relative(file)}:${line}: ${message}`);

function decodeEntities(value) {
  const named = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: '\u00a0' };
  return value.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (match, entity) => {
    if (!entity.startsWith('#')) return named[entity.toLowerCase()] ?? match;
    const code = /^#x/i.test(entity) ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

function attributes(source) {
  const result = new Map();
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const match of source.matchAll(pattern)) {
    result.set(match[1].toLowerCase(), decodeEntities(match[2] ?? match[3] ?? match[4] ?? ''));
  }
  return result;
}

function readDocument(file) {
  if (documents.has(file)) return documents.get(file);
  const source = fs.readFileSync(file, 'utf8');
  // Preserve offsets/line numbers while excluding comments and raw-text content.
  const blank = value => value.replace(/[^\r\n]/g, ' ');
  let markup = source.replace(/<!--[\s\S]*?-->/g, blank);
  markup = markup.replace(/(<(?:script|style|textarea)\b(?:[^>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)(<\/(?:script|style|textarea)\s*>)/gi,
    (_, open, contents, close) => open + blank(contents) + close);
  const lineStarts = [0];
  for (let index = 0; index < markup.length; index++) if (markup[index] === '\n') lineStarts.push(index + 1);
  const lineAt = index => {
    let low = 0, high = lineStarts.length;
    while (low + 1 < high) {
      const middle = (low + high) >>> 1;
      if (lineStarts[middle] <= index) low = middle; else high = middle;
    }
    return low + 1;
  };
  const tags = [];
  for (const match of markup.matchAll(/<([a-z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    tags.push({ name: match[1].toLowerCase(), attrs: attributes(match[2]), line: lineAt(match.index) });
  }
  const ids = new Set();
  const duplicateIds = [];
  for (const tag of tags) {
    const id = tag.attrs.get('id');
    if (id) {
      if (ids.has(id)) duplicateIds.push({ id, line: tag.line });
      ids.add(id);
    }
    if (tag.name === 'a' && tag.attrs.get('name')) ids.add(tag.attrs.get('name'));
  }
  const document = { tags, ids, duplicateIds };
  documents.set(file, document);
  return document;
}

function findPages(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const file = path.join(directory, entry.name);
    if (entry.isDirectory() && !excludedDirectories.has(entry.name)) files.push(...findPages(file));
    else if (entry.isFile() && /\.html?$/i.test(entry.name)) files.push(file);
  }
  return files;
}

function localReference(value, from, line, attribute) {
  const url = value.trim();
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return null;
  if (!url && attribute !== 'href') {
    report(from, line, `${attribute} is empty.`);
    return null;
  }
  const hashAt = url.indexOf('#');
  let fragment = hashAt < 0 ? '' : url.slice(hashAt + 1);
  let pathname = (hashAt < 0 ? url : url.slice(0, hashAt)).split('?')[0];
  try {
    pathname = decodeURIComponent(pathname);
    fragment = decodeURIComponent(fragment).split(':~:text=')[0];
  } catch {
    report(from, line, `${attribute} contains invalid URL encoding: ${value}`);
    return null;
  }
  let target = pathname ? path.resolve(pathname.startsWith('/') ? root : path.dirname(from), pathname.replace(/^\/+/, '')) : from;
  if (!insideRoot(target)) {
    report(from, line, `${attribute} leaves the site directory: ${value}`);
    return null;
  }
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
  counts.references++;
  if (retiredPages.has(relative(target).toLowerCase())) report(from, line, `Link to retired project: ${value}`);
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    report(from, line, `Missing ${attribute} target: ${value}`);
    return null;
  }
  if (attribute === 'href' && fragment && /\.html?$/i.test(target)) {
    if (!readDocument(target).ids.has(fragment)) report(from, line, `Missing fragment #${fragment} in ${relative(target)}.`);
  }
  return target;
}

function gifFrameCount(data) {
  let offset = 13 + ((data[10] & 0x80) ? 3 * (2 ** ((data[10] & 7) + 1)) : 0);
  let frames = 0;
  const skipBlocks = () => {
    while (offset < data.length) {
      const length = data[offset++];
      if (!length) return;
      offset += length;
    }
    throw new Error('Truncated GIF data.');
  };
  while (offset < data.length) {
    const marker = data[offset++];
    if (marker === 0x3b) return frames;
    if (marker === 0x21) { offset++; skipBlocks(); }
    else if (marker === 0x2c) {
      if (offset + 9 > data.length) throw new Error('Truncated GIF image descriptor.');
      const flags = data[offset + 8]; offset += 9;
      if (flags & 0x80) offset += 3 * (2 ** ((flags & 7) + 1));
      offset++; skipBlocks(); frames++;
    } else throw new Error('Invalid GIF block.');
  }
  throw new Error('Missing GIF trailer.');
}

function imageInfo(file) {
  if (media.has(file)) return media.get(file);
  const data = fs.readFileSync(file);
  let info;
  if (data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && data.length >= 24) {
    info = { width: data.readUInt32BE(16), height: data.readUInt32BE(20), format: 'PNG' };
  } else if (/^GIF8[79]a$/.test(data.toString('ascii', 0, 6)) && data.length >= 13) {
    info = { width: data.readUInt16LE(6), height: data.readUInt16LE(8), format: 'GIF', frames: gifFrameCount(data) };
  } else if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
    for (let offset = 12; offset + 8 <= data.length;) {
      const type = data.toString('ascii', offset, offset + 4);
      const length = data.readUInt32LE(offset + 4), start = offset + 8;
      if (start + length > data.length) throw new Error('Truncated WebP chunk.');
      if (type === 'VP8X' && length >= 10) info = { width: 1 + data.readUIntLE(start + 4, 3), height: 1 + data.readUIntLE(start + 7, 3), format: 'WebP' };
      else if (type === 'VP8 ' && length >= 10) info = { width: data.readUInt16LE(start + 6) & 0x3fff, height: data.readUInt16LE(start + 8) & 0x3fff, format: 'WebP' };
      else if (type === 'VP8L' && length >= 5) {
        const bits = data.readUInt32LE(start + 1);
        info = { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff), format: 'WebP' };
      }
      if (info) break;
      offset = start + length + (length & 1);
    }
  } else if (data[0] === 0xff && data[1] === 0xd8) {
    let offset = 2;
    const startsOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    while (offset + 4 < data.length) {
      if (data[offset++] !== 0xff) continue;
      while (data[offset] === 0xff) offset++;
      const marker = data[offset++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      const length = data.readUInt16BE(offset);
      if (length < 2 || offset + length > data.length) throw new Error('Truncated JPEG segment.');
      if (startsOfFrame.has(marker) && length >= 7) {
        info = { width: data.readUInt16BE(offset + 5), height: data.readUInt16BE(offset + 3), format: 'JPEG' }; break;
      }
      offset += length;
    }
  } else if (/\.svg$/i.test(file)) {
    const svg = data.toString('utf8').match(/<svg\b((?:[^>"']|"[^"]*"|'[^']*')*)>/i);
    if (svg) {
      const attrs = attributes(svg[1]);
      const viewBox = (attrs.get('viewbox') ?? '').trim().split(/[\s,]+/).map(Number);
      const dimension = name => {
        const raw = attrs.get(name) ?? '';
        return /^\d+(?:\.\d+)?(?:px)?$/.test(raw) ? Number.parseFloat(raw) : NaN;
      };
      const width = dimension('width'), height = dimension('height');
      info = { width: Number.isFinite(width) ? width : viewBox[2], height: Number.isFinite(height) ? height : viewBox[3], format: 'SVG' };
    }
  }
  if (!info || !(info.width > 0 && info.height > 0)) throw new Error('Cannot read image dimensions (supported: PNG, JPEG, GIF, WebP, SVG).');
  media.set(file, info);
  return info;
}

function checkImage(tag, file, targets) {
  counts.images++;
  if (!tag.attrs.has('alt')) report(file, tag.line, '<img> is missing its alt attribute (use alt="" for decorative images).');
  const width = tag.attrs.get('width') ?? '', height = tag.attrs.get('height') ?? '';
  const hasDimensions = /^[1-9]\d*$/.test(width) && /^[1-9]\d*$/.test(height);
  if (!hasDimensions) report(file, tag.line, '<img> needs positive integer width and height attributes.');
  if (!tag.attrs.has('src')) report(file, tag.line, '<img> has no src.');
  const posterFile = targets.get('src');
  let poster;
  if (posterFile) {
    try {
      poster = imageInfo(posterFile);
      if (hasDimensions && Math.abs((Number(width) / Number(height)) / (poster.width / poster.height) - 1) > 0.02) {
        report(file, tag.line, `Image aspect ratio differs from width/height: ${relative(posterFile)} is ${poster.width}×${poster.height}, declared ${width}×${height}.`);
      }
    } catch (error) { report(file, tag.line, `${relative(posterFile)}: ${error.message}`); }
  }
  const motionFile = targets.get('data-motion-src');
  if (motionFile) {
    counts.motions++;
    try {
      const motion = imageInfo(motionFile);
      if (motion.format === 'GIF' && motion.frames < 2) report(file, tag.line, `Motion GIF has fewer than two frames: ${relative(motionFile)}.`);
      if (poster && Math.abs((poster.width / poster.height) / (motion.width / motion.height) - 1) > 0.02) {
        report(file, tag.line, `Motion/poster aspect ratios differ: ${relative(motionFile)} ${motion.width}×${motion.height}; poster ${poster.width}×${poster.height}.`);
      }
      motionPairs.set(`${motionFile}|${posterFile}`, `${relative(motionFile)} ${motion.width}×${motion.height}${motion.frames ? `, ${motion.frames} frames` : ''}; poster ${poster ? `${poster.width}×${poster.height}` : 'unavailable'}`);
    } catch (error) { report(file, tag.line, `${relative(motionFile)}: ${error.message}`); }
  }
}

// Old URLs kept as small redirect pages: check that each target exists, then skip page checks.
const redirectPattern = /<meta http-equiv="refresh" content="0; url=([^"]+)">/i;
const pages = findPages(root).filter(file => {
  if (retiredPages.has(relative(file).toLowerCase())) return false;
  const match = redirectPattern.exec(fs.readFileSync(file, 'utf8'));
  if (!match) return true;
  if (!fs.existsSync(path.join(path.dirname(file), match[1].split('#')[0]))) report(file, 1, `Redirect target is missing: ${match[1]}`);
  return false;
}).sort();
for (const file of pages) {
  counts.pages++;
  const document = readDocument(file);
  for (const name of ['h1', 'main']) {
    const total = document.tags.filter(tag => tag.name === name).length;
    if (total !== 1) report(file, 1, `Expected exactly one <${name}>; found ${total}.`);
  }
  for (const duplicate of document.duplicateIds) report(file, duplicate.line, `Duplicate id="${duplicate.id}".`);
  for (const tag of document.tags) {
    const targets = new Map();
    for (const attribute of ['href', 'src', 'data-motion-src']) {
      if (tag.attrs.has(attribute)) targets.set(attribute, localReference(tag.attrs.get(attribute), file, tag.line, attribute));
    }
    if (tag.name === 'img') checkImage(tag, file, targets);
  }
}

const output = [`Checked ${counts.pages} active HTML pages, ${counts.references} local references, ${counts.images} images, and ${counts.motions} motion uses.`];
if (motionPairs.size) {
  output.push('\nVerified media dimensions:');
  for (const pair of [...motionPairs.values()].sort()) output.push(`  ${pair}`);
}
if (errors.length) {
  output.push(`\n${errors.length} issue${errors.length === 1 ? '' : 's'} found:`);
  for (const error of errors) output.push(`  ${error}`);
  console.error(output.join('\n'));
  process.exitCode = 1;
} else {
  output.push('\nStatic site checks passed. External destinations and visual/interactive behavior require separate review.');
  console.log(output.join('\n'));
}
