import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const contentSource = fs.readFileSync(path.join(root, 'content.js'), 'utf8');
const backgroundSource = fs.readFileSync(path.join(root, 'background.js'), 'utf8');
const popupSource = fs.readFileSync(path.join(root, 'popup.js'), 'utf8');

// Extract pure helper sections for unit testing without external dependencies.
const extractBetween = (source, startMarker, endMarker) => {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  if (start === -1 || end === -1) {
    throw new Error(`Could not locate test slice between "${startMarker}" and "${endMarker}".`);
  }
  return source.slice(start, end);
};

// --- Syntax check ---
for (const [name, src] of [
  ['content.js', contentSource],
  ['background.js', backgroundSource],
  ['popup.js', popupSource]
]) {
  new vm.Script(src, { filename: name });
}
console.log('PASS: JavaScript syntax checks (content.js, background.js, popup.js)');

// --- content.js pure matching tests ---
const contentSlice = [
  extractBetween(contentSource, 'const fieldPatterns =', 'const isElementVisible ='),
  extractBetween(contentSource, 'const splitCamelCase =', 'const findNearbyLabelText ='),
  extractBetween(contentSource, 'const normalize =', 'const pause =')
].join('\n');

const contentCtx = vm.createContext({
  HTMLInputElement: class HTMLInputElement {},
  HTMLSelectElement: class HTMLSelectElement {},
  HTMLTextAreaElement: class HTMLTextAreaElement {}
});
vm.runInContext(
  `${contentSlice}
  function classifyDescriptor(descriptor, isInput = true) {
    const cleaned = splitCamelCase(descriptor).toLowerCase().replace(/[_-]+/g, ' ').replace(/\\s+/g, ' ').trim();
    if (!cleaned || /user.?name/.test(cleaned)) return null;
    const match = fieldPatterns.find(([, pattern]) => pattern.test(cleaned));
    if (!match) return null;
    const category = match[0];
    if (category === 'name' && excludedNamePattern.test(cleaned)) return null;
    if (category === 'identityType' && isInput && /\\b(?:number|no\\.?|#)\\b/.test(cleaned)) return 'identityNumber';
    return category;
  }
  globalThis.__test = { classifyDescriptor, pickBestOption, normalize, splitCamelCase };`,
  contentCtx
);

const { classifyDescriptor, pickBestOption, splitCamelCase } = contentCtx.__test;

// camelCase & TTD field names
assert.equal(splitCamelCase('photoIdType'), 'photo Id Type');
assert.equal(classifyDescriptor('fName0'), 'name');
assert.equal(classifyDescriptor('sevakName'), 'name');
assert.equal(classifyDescriptor('spvrName'), 'name');
assert.equal(classifyDescriptor('fullName'), 'name');
assert.equal(classifyDescriptor('photoIdType'), 'identityType');
assert.equal(classifyDescriptor('idType'), 'identityType');
assert.equal(classifyDescriptor('idProof'), 'identityType');
assert.equal(classifyDescriptor('photoIdProofNumber', true), 'identityNumber');
assert.equal(classifyDescriptor('idProofNumber', true), 'identityNumber');
assert.equal(classifyDescriptor('idNumber', true), 'identityNumber');
assert.equal(classifyDescriptor('passportNumber', true), 'passportNumber');
assert.equal(classifyDescriptor('pilgrimEmail'), 'email');
assert.equal(classifyDescriptor('emailId'), 'email');
assert.equal(classifyDescriptor('gotram'), 'gothram');
assert.equal(classifyDescriptor('gothra'), 'gothram');
assert.equal(classifyDescriptor('age'), 'age');

// False-positive exclusions
assert.equal(classifyDescriptor('language'), null);
assert.equal(classifyDescriptor('village'), null);
assert.equal(classifyDescriptor('message'), null);
assert.equal(classifyDescriptor('userName'), null);
assert.equal(classifyDescriptor('fatherName'), null);
assert.equal(classifyDescriptor('companyName'), null);
assert.equal(classifyDescriptor('statement'), null);
console.log('PASS: Field classification & false-positive exclusion tests');

// Option matching (exact > alias > substring)
const mkOpt = (value, text) => ({ value, text });
const getVT = (item) => ({
  optionValue: contentCtx.__test.normalize(item.value),
  optionText: contentCtx.__test.normalize(item.text)
});

assert.equal(
  pickBestOption(
    [mkOpt('BIOT', 'British Indian Ocean Territory'), mkOpt('IN', 'India')],
    'India',
    'country',
    getVT
  ).value,
  'IN'
);
assert.equal(
  pickBestOption(
    [mkOpt('1', 'Aadhaar Card'), mkOpt('2', 'Passport')],
    'Aadhaar',
    'identityType',
    getVT
  ).value,
  '1'
);
assert.equal(
  pickBestOption(
    [mkOpt('OD', 'Orissa'), mkOpt('AP', 'Andhra Pradesh')],
    'Odisha',
    'state',
    getVT
  ).value,
  'OD'
);
assert.equal(
  pickBestOption(
    [mkOpt('PY', 'Pondicherry'), mkOpt('TN', 'Tamil Nadu')],
    'Puducherry',
    'state',
    getVT
  ).value,
  'PY'
);
assert.equal(
  pickBestOption([mkOpt('M', 'M'), mkOpt('F', 'F')], 'Male', 'gender', getVT).value,
  'M'
);
assert.equal(
  pickBestOption([mkOpt('O', 'Transgender')], 'Other', 'gender', getVT).value,
  'O'
);
console.log('PASS: Option matching & alias tests');

// --- background.js release-notice parsing tests ---
const bgSlice = extractBetween(backgroundSource, 'const normalizeText =', 'const serviceMatches =');
const bgCtx = vm.createContext({});
vm.runInContext(`${bgSlice}\nglobalThis.__bg = { isBookingReleaseNotice, parseReleaseTime };`, bgCtx);
const { isBookingReleaseNotice, parseReleaseTime } = bgCtx.__bg;

assert.equal(isBookingReleaseNotice('Special Entry Darshan tickets will be available on 25-12-2026 at 10:00 AM'), true);
assert.equal(isBookingReleaseNotice('Special Entry Darshan booking has been completed'), false);
assert.equal(isBookingReleaseNotice('Booking is closed for this month'), false);
assert.equal(typeof parseReleaseTime('Special Entry Darshan will be released on 25-12-2026 at 10:00 AM'), 'number');
assert.equal(parseReleaseTime('Special Entry Darshan booking has been completed'), null);
console.log('PASS: Release notice parsing tests');

console.log('\nAll unit tests passed.');
