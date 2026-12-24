(() => {
if (window.__ttdPilgrimAssistantLoaded) return;
window.__ttdPilgrimAssistantLoaded = true;

const fieldPatterns = [
  ['email', /\b(?:pilgrim\s*email|email\s*id|e-?mail)\b/],
  ['phone', /\b(?:mobile|phone|contact\s*(?:number|no\.?))\b/],
  ['postalCode', /\b(?:postal|zip\s*code|pin\s*code|pincode)\b/],
  ['gothram', /\b(?:goth?ram|goth?ra)\b/],
  ['city', /\bcity\b/],
  ['state', /\b(?:state|province)\b/],
  ['visaDetails', /\b(?:visa|oci)\b/],
  ['passportNumber', /\bpassport\s*(?:number|no\.?|#)\b|\bpassport\b(?!\s*type)/],
  ['identityNumber', /\b(?:aadhaar|aadhar|uidai?)\b|\b(?:photo\s*)?(?:id|identity|proof|document)\s*(?:proof\s*)?(?:number|no\.?|#)\b/],
  ['identityType', /\b(?:photo\s*)?(?:id|identity|proof|document)\s*(?:type|proof)\b|\bpassport\s*type\b|\bid\s*proof\b/],
  ['age', /\bage\b/],
  ['gender', /\b(?:gender|sex)\b/],
  ['country', /\b(?:country|nationality)\b/],
  ['address', /\baddress\b/],
  ['name', /\b(?:pilgrim|devotee|sevak|spvr|full)\s*name\d*\b|\bf\s*name\d*\b|\bfname\d*\b|\bname\d*\b/]
];

const dropdownCategories = new Set(['gender', 'identityType', 'country', 'state', 'city']);

const fillOrder = [
  'age',
  'identityType',
  'identityNumber',
  'passportNumber',
  'visaDetails',
  'name',
  'gender',
  'country',
  'state',
  'city',
  'address',
  'postalCode',
  'email',
  'phone',
  'gothram'
];

const stateAliasGroups = [
  ['odisha', 'orissa'],
  ['puducherry', 'pondicherry'],
  ['uttarakhand', 'uttaranchal'],
  ['jammuandkashmir', 'jandk', 'jk'],
  ['dadraandnagarhavelianddamananddiu', 'dadraandnagarhaveli', 'damananddiu']
];

const excludedNamePattern = /\b(?:user\s*name|username|father|mother|spouse|husband|wife|guardian|company|organization|organisation|bank|nominee|emergency|card\s*holder)\b/;

const fillableInputTypes = new Set([
  '',
  'text',
  'number',
  'email',
  'tel',
  'search',
  'url'
]);

const isElementVisible = (element) => {
  if (!element || !element.isConnected) return false;
  if (element.closest('.ng-hide, [hidden], [aria-hidden="true"]')) return false;
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const looksLikeCombobox = (element) => {
  if (!element) return false;
  if (element.getAttribute('role') === 'combobox') return true;
  if (element.getAttribute('aria-haspopup') === 'listbox') return true;
  if (element.getAttribute('aria-autocomplete') === 'list') return true;
  if (element.hasAttribute('aria-expanded')) return true;
  return false;
};

const isFillableControl = (element, options = {}) => {
  if (!element || (!options.allowDisabled && element.disabled)) return false;
  if (!isElementVisible(element)) return false;
  if (element instanceof HTMLInputElement) {
    const type = (element.type || '').toLowerCase();
    if (!fillableInputTypes.has(type)) return false;
    if (element.readOnly) {
      if (looksLikeCombobox(element)) return true;
      const category = classify(element);
      return Boolean(category && dropdownCategories.has(category));
    }
    return true;
  }
  return element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;
};

const controls = () => Array.from(document.querySelectorAll('input, select, textarea'))
  .filter((element) => isFillableControl(element));

const splitCamelCase = (value) => String(value || '')
  .replace(/([a-z])([A-Z])/g, '$1 $2')
  .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');

const findNearbyLabelText = (element) => {
  let container = element.parentElement;
  for (let depth = 0; depth < 2 && container; depth += 1) {
    const controlCount = container.querySelectorAll('input, select, textarea').length;
    if (controlCount === 1) {
      const labelEl = container.querySelector('label, legend, [class*="label"]');
      if (labelEl && !labelEl.contains(element)) {
        const text = labelEl.textContent && labelEl.textContent.trim();
        if (text && text.length <= 80) return text;
      }
    }
    container = container.parentElement;
  }
  return '';
};

const descriptorFor = (element) => {
  const attributes = [
    element.name,
    element.id,
    element.getAttribute('placeholder'),
    element.getAttribute('data-placeholder'),
    element.getAttribute('aria-label'),
    element.getAttribute('formcontrolname'),
    element.getAttribute('autocomplete'),
    element.getAttribute('title'),
    element.getAttribute('data-testid')
  ];
  let hasExplicitLabel = false;
  if (element.labels && element.labels.length > 0) {
    hasExplicitLabel = true;
    attributes.push(...Array.from(element.labels, (label) => label.textContent));
  }
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const labelledText = labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').filter(Boolean);
    if (labelledText.length > 0) {
      hasExplicitLabel = true;
      attributes.push(...labelledText);
    }
  }
  const parentLabel = element.closest('label');
  if (parentLabel) {
    hasExplicitLabel = true;
    attributes.push(parentLabel.textContent);
  }
  if (!hasExplicitLabel) {
    const nearby = findNearbyLabelText(element);
    if (nearby) attributes.push(nearby);
  }
  return attributes
    .filter(Boolean)
    .map(splitCamelCase)
    .join(' ')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const classify = (element) => {
  const descriptor = descriptorFor(element);
  if (!descriptor) return null;
  if (/user.?name/.test(descriptor)) return null;
  const match = fieldPatterns.find(([, pattern]) => pattern.test(descriptor));
  if (!match) return null;
  const category = match[0];
  if (category === 'name' && excludedNamePattern.test(descriptor)) return null;
  if (category === 'identityType' && element instanceof HTMLInputElement && /\b(?:number|no\.?|#)\b/.test(descriptor)) {
    return 'identityNumber';
  }
  return category;
};

const normalize = (value) => String(value || '')
  .toLowerCase()
  .replace(/&/g, 'and')
  .replace(/[^a-z0-9]/g, '');

const matchStateAlias = (wanted, candidate) => stateAliasGroups.some(
  (group) => group.includes(wanted) && group.some((alias) => candidate === alias || candidate.includes(alias))
);

const matchOptionText = (wanted, optionValue, optionText, category) => {
  if (!wanted) return 0;
  if (optionValue === wanted || optionText === wanted) return 3;
  const candidate = `${optionValue} ${optionText}`;
  if (category === 'gender') {
    if (wanted === 'male' && (optionValue === 'm' || optionText === 'm')) return 2;
    if (wanted === 'female' && (optionValue === 'f' || optionText === 'f')) return 2;
    if (wanted === 'other' && (optionValue === 'o' || optionText === 'o' || /other|transgender/.test(candidate))) return 2;
  }
  if (category === 'identityType') {
    if (/aadhaar|aadhar|uid/.test(wanted) && /aadhaar|aadhar|uid/.test(candidate)) return 2;
    if (/voter|epic/.test(wanted) && /voter|epic/.test(candidate)) return 2;
    if (/driving|licen[cs]e|\bdl\b/.test(wanted) && /driving|licen[cs]e/.test(candidate)) return 2;
    if (/passport/.test(wanted) && /passport/.test(candidate)) return 2;
  }
  if (category === 'state' && (matchStateAlias(wanted, optionText) || matchStateAlias(wanted, optionValue))) {
    return 2;
  }
  if (category === 'city') {
    const stripDistrictSuffix = (text) => text.replace(/(?:urban|rural|north|south|east|west)$/i, '');
    const strippedWanted = stripDistrictSuffix(wanted);
    const strippedOption = stripDistrictSuffix(optionText);
    if (strippedWanted && strippedOption && (strippedOption === strippedWanted || strippedOption.includes(strippedWanted))) {
      return 2;
    }
  }
  if ((optionValue && optionValue.includes(wanted)) || (optionText && optionText.includes(wanted))) return 1;
  return 0;
};

const pickBestOption = (items, value, category, getValueAndText) => {
  const wanted = normalize(value);
  if (!wanted) return null;
  let bestItem = null;
  let bestScore = 0;
  for (const item of items) {
    const { optionValue, optionText } = getValueAndText(item);
    const score = matchOptionText(wanted, optionValue, optionText, category);
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
      if (score === 3) break;
    }
  }
  return bestItem;
};

const pause = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

const settle = () => new Promise((resolve) => {
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
  } else {
    window.setTimeout(resolve, 32);
  }
});

const blurField = (element, isCombobox) => {
  if (isCombobox) {
    element.dispatchEvent(new FocusEvent('blur', { bubbles: false }));
    element.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    return;
  }
  try {
    element.focus({ preventScroll: true });
    element.blur();
  } catch (_error) {
    element.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  }
};

const rewindReactTracker = (element, previousValue) => {
  if (element && element._valueTracker && typeof element._valueTracker.setValue === 'function') {
    element._valueTracker.setValue(previousValue);
  }
};

const selectOption = (element, value, category) => {
  const options = Array.from(element.options).filter((item) => {
    const optionValue = normalize(item.value);
    const optionText = normalize(item.textContent);
    return !item.disabled && (optionValue || optionText);
  });
  const option = pickBestOption(options, value, category, (item) => ({
    optionValue: normalize(item.value),
    optionText: normalize(item.textContent)
  }));
  if (!option) return false;
  const previousValue = element.value;
  element.value = option.value;
  rewindReactTracker(element, previousValue);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  blurField(element, false);
  return true;
};

const dropdownOptionSelector = [
  '[role="option"]',
  'mat-option',
  '[class*="floatingDropdown_listItem"]',
  '[class*="dropdown_scroll"] li',
  '.dropdown_scroll li',
  'ul[role="listbox"] li',
  '.dropdown-item'
].join(', ');

const findVisibleDropdownOptions = () => Array.from(document.querySelectorAll(dropdownOptionSelector))
  .filter((item) => isElementVisible(item) && normalize(item.textContent));

const clickElement = (element) => {
  try {
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
  } catch (_error) {
    // PointerEvent may not be available in older contexts.
  }
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
  element.click();
};

const selectComboboxOption = async (element, value, category) => {
  clickElement(element);
  let options = [];
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await pause(50);
    options = findVisibleDropdownOptions();
    if (options.length > 0) break;
  }
  if (options.length === 0) {
    blurField(element, true);
    return false;
  }
  const match = pickBestOption(options, value, category, (item) => ({
    optionValue: normalize(item.getAttribute('data-value') || ''),
    optionText: normalize(item.textContent)
  }));
  if (!match) {
    blurField(element, true);
    return false;
  }
  clickElement(match);
  await settle();
  blurField(element, true);
  return true;
};

const dispatchValueEvents = (element, value) => {
  try {
    element.dispatchEvent(new InputEvent('input', {
      bubbles: true,
      data: String(value),
      inputType: 'insertText'
    }));
  } catch (_error) {
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
  element.dispatchEvent(new Event('change', { bubbles: true }));
};

const sanitizeFieldValue = (value, category, person) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (category === 'identityNumber') {
    const idType = normalize(person && person.identityType);
    const digitsOnly = raw.replace(/[\s-]+/g, '');
    if (idType.includes('aadhaar') || idType.includes('aadhar') || /^\d{12}$/.test(digitsOnly)) {
      return digitsOnly;
    }
  }
  return raw;
};

const waitForEnabled = async (element, timeoutMs = 1200) => {
  if (!element || !element.disabled) return Boolean(element && !element.disabled);
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    await pause(100);
    if (!element.isConnected) return false;
    if (!element.disabled) return true;
  }
  return false;
};

const setControlValue = async (element, value, category, person) => {
  const cleaned = sanitizeFieldValue(value, category, person);
  if (!cleaned || String(element.value || '').trim()) return false;
  if (element instanceof HTMLSelectElement) {
    return selectOption(element, cleaned, category);
  }
  const isCombo = element instanceof HTMLInputElement &&
    (looksLikeCombobox(element) || (element.readOnly && dropdownCategories.has(category)));
  if (isCombo) {
    return selectComboboxOption(element, cleaned, category);
  }
  const previousValue = element.value;
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
  setter.call(element, cleaned);
  rewindReactTracker(element, previousValue);
  dispatchValueEvents(element, cleaned);
  blurField(element, false);
  return true;
};

const getValue = (person, generalDetails, category) => {
  switch (category) {
    case 'passportNumber':
      return person.passportNumber || (normalize(person.identityType) === 'passport' ? person.identityNumber : '');
    case 'identityNumber':
      return person.identityNumber || '';
    case 'email':
    case 'phone':
    case 'city':
    case 'state':
    case 'postalCode':
    case 'gothram':
      return (person[category] || '') || (generalDetails[category] || '');
    default:
      return (person[category] || '') || (generalDetails[category] || '');
  }
};

const lastFillLog = new Map();

const highlightField = (element, ok) => {
  if (!element || !element.isConnected) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const previousOutline = element.style.outline;
  const previousOffset = element.style.outlineOffset;
  element.style.outline = ok ? '2px solid #287452' : '2px solid #d97706';
  element.style.outlineOffset = '1px';
  window.setTimeout(() => {
    if (element.isConnected) {
      element.style.outline = previousOutline;
      element.style.outlineOffset = previousOffset;
    }
  }, 4000);
};

const recheckFields = async (written) => {
  if (!written || written.length === 0) return;
  await settle();
  for (const item of written) {
    const { element, value, category, person } = item;
    if (!element || !element.isConnected || element.disabled) continue;
    if (!String(element.value || '').trim()) {
      await setControlValue(element, value, category, person);
    }
  }
};

const undoLastFill = async () => {
  if (lastFillLog.size === 0) return 0;
  let restored = 0;
  for (const [element, previousValue] of lastFillLog.entries()) {
    if (!element || !element.isConnected || element.disabled) continue;
    if (element instanceof HTMLSelectElement) {
      const prev = element.value;
      element.value = previousValue;
      rewindReactTracker(element, prev);
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      blurField(element, false);
      restored += 1;
    } else if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      const prev = element.value;
      const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
      setter.call(element, previousValue);
      rewindReactTracker(element, prev);
      dispatchValueEvents(element, previousValue);
      blurField(element, looksLikeCombobox(element));
      restored += 1;
    }
  }
  lastFillLog.clear();
  await settle();
  return restored;
};

const getScopedContainers = () => Array.from(document.querySelectorAll('[class*="sevakContainer"]'))
  .filter((container) => isElementVisible(container));

const fillForm = async (pilgrims, generalDetails) => {
  lastFillLog.clear();
  const written = [];
  const sharedCategories = new Set(['email', 'phone', 'city', 'state', 'postalCode', 'gothram']);
  const scopedContainers = getScopedContainers();

  const fillControl = async (element, person, category) => {
    const value = getValue(person, generalDetails, category);
    if (!value) return false;
    if (element.disabled) {
      if (category === 'identityNumber' || category === 'city' || category === 'state') {
        const enabled = await waitForEnabled(element);
        if (!enabled) return false;
      } else {
        return false;
      }
    }
    const previousValue = element.value || '';
    if (await setControlValue(element, value, category, person)) {
      lastFillLog.set(element, previousValue);
      written.push({ element, value, category, person });
      highlightField(element, true);
      await settle();
      return true;
    }
    return false;
  };

  let filled = 0;
  if (scopedContainers.length > 0) {
    for (let index = 0; index < Math.min(scopedContainers.length, pilgrims.length); index += 1) {
      const person = pilgrims[index];
      const containerControls = Array.from(scopedContainers[index].querySelectorAll('input, select, textarea'))
        .filter((element) => isFillableControl(element, { allowDisabled: true }));
      const byCategory = new Map();
      for (const element of containerControls) {
        const category = classify(element);
        if (!category) continue;
        if (!byCategory.has(category)) byCategory.set(category, []);
        byCategory.get(category).push(element);
      }
      for (const category of fillOrder) {
        const elements = byCategory.get(category);
        if (!elements || elements.length === 0) continue;
        if (await fillControl(elements[0], person, category)) filled += 1;
      }
    }
    await recheckFields(written);
    return filled;
  }

  const pageControls = Array.from(document.querySelectorAll('input, select, textarea'))
    .filter((element) => isFillableControl(element, { allowDisabled: true }));
  const byCategory = new Map();
  for (const element of pageControls) {
    const category = classify(element);
    if (!category) continue;
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(element);
  }

  for (const category of fillOrder) {
    const elements = byCategory.get(category);
    if (!elements || elements.length === 0) continue;
    const people = sharedCategories.has(category) ? [pilgrims[0]] : pilgrims;
    for (let index = 0; index < Math.min(elements.length, people.length); index += 1) {
      if (await fillControl(elements[index], people[index], category)) filled += 1;
    }
  }
  await recheckFields(written);
  return filled;
};

const getSavedAutofillData = (saved) => {
  const people = Array.isArray(saved.pilgrims) ? saved.pilgrims : [];
  const group = Array.isArray(saved.groups)
    ? saved.groups.find((item) => item && item.id === saved.activeGroupId)
    : null;
  const ids = group
    ? (Array.isArray(group.pilgrimIds) ? group.pilgrimIds : [])
    : (Array.isArray(saved.selectedPilgrimIds) ? saved.selectedPilgrimIds : []);
  return {
    pilgrims: people.filter((person) => person && ids.includes(person.id)),
    generalDetails: group && group.generalDetails && typeof group.generalDetails === 'object'
      ? group.generalDetails
      : (saved.generalDetails || {})
  };
};

const mountAutofillPrompt = () => {
  const host = document.createElement('div');
  host.id = 'ttd-pilgrim-assistant-prompt';
  host.style.cssText = 'position:fixed;right:18px;top:88px;z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .panel {
      width: 292px;
      padding: 15px;
      border: 1px solid rgba(255,255,255,.2);
      border-radius: 14px;
      background: #30231f;
      box-shadow: 0 12px 38px rgba(0,0,0,.3);
      color: #fffaf3;
      font: 13px/1.45 "Segoe UI", Arial, sans-serif;
    }
    .heading { display:flex; align-items:center; justify-content:space-between; gap:8px; cursor:grab; touch-action:none; user-select:none; }
    .heading:active, .collapsed:active { cursor:grabbing; }
    .title { font-size:14px; font-weight:700; }
    .close {
      width:26px; height:26px; padding:0; border:0; border-radius:7px;
      background:rgba(255,255,255,.1); color:#fff; font-size:18px; cursor:pointer;
      touch-action:manipulation;
    }
    .detail { margin:7px 0 12px; color:#e7d5c6; font-size:12px; }
    .actions { display:flex; gap:7px; }
    button {
      display:inline-flex; min-height:34px; align-items:center; justify-content:center;
      box-sizing:border-box; padding:7px 10px; border:1px solid transparent;
      border-radius:8px; font:600 12px "Segoe UI", Arial, sans-serif;
      text-decoration:none; cursor:pointer;
    }
    .fill { flex:1; background:#e5a056; color:#2f2118; }
    .fill:hover { background:#f0b76f; }
    .fill:disabled { opacity:.55; cursor:default; }
    .manage { background:rgba(255,255,255,.09); border-color:rgba(255,255,255,.15); color:#fff; }
    .manage:hover { background:rgba(255,255,255,.17); }
    .status { min-height:16px; margin:9px 0 0; color:#e7d5c6; font-size:11px; }
    .status.error { color:#ffc0ae; }
    .collapsed {
      padding:10px 13px; border:1px solid rgba(255,255,255,.2); border-radius:999px;
      background:#30231f; box-shadow:0 6px 22px rgba(0,0,0,.25); color:#fff;
      font:600 12px "Segoe UI", Arial, sans-serif; cursor:grab; touch-action:none; user-select:none;
    }
    @media (max-width:480px) { .panel { width:min(292px, calc(100vw - 56px)); } }
  `;
  const panel = document.createElement('section');
  panel.className = 'panel';
  const heading = document.createElement('div');
  heading.className = 'heading';
  const title = document.createElement('span');
  title.className = 'title';
  title.textContent = 'TTD Pilgrim Assistant';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'close';
  close.setAttribute('aria-label', 'Minimize autofill assistant');
  close.title = 'Minimize autofill assistant';
  close.textContent = '×';
  heading.title = 'Drag to move the autofill assistant';
  heading.append(title, close);

  const detail = document.createElement('p');
  detail.className = 'detail';
  detail.textContent = 'Checking saved pilgrims…';
  const actions = document.createElement('div');
  actions.className = 'actions';
  const fillButton = document.createElement('button');
  fillButton.type = 'button';
  fillButton.className = 'fill';
  fillButton.textContent = 'Fill open form';
  const undoButton = document.createElement('button');
  undoButton.type = 'button';
  undoButton.className = 'manage';
  undoButton.textContent = 'Undo';
  undoButton.hidden = true;
  const manageButton = document.createElement('button');
  manageButton.type = 'button';
  manageButton.className = 'manage';
  manageButton.textContent = 'Manage';
  actions.append(fillButton, undoButton, manageButton);
  const status = document.createElement('p');
  status.className = 'status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  panel.append(heading, detail, actions, status);

  const collapsed = document.createElement('button');
  collapsed.type = 'button';
  collapsed.className = 'collapsed';
  collapsed.title = 'Drag to move, or click to reopen the autofill assistant';
  collapsed.textContent = 'TTD Autofill';
  collapsed.hidden = true;
  shadow.append(style, panel, collapsed);

  const setStatus = (message, isError) => {
    status.textContent = message;
    status.classList.toggle('error', Boolean(isError));
  };
  const setPosition = (left, top) => {
    const maxLeft = Math.max(0, window.innerWidth - host.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - host.offsetHeight);
    host.style.left = `${Math.min(maxLeft, Math.max(0, left))}px`;
    host.style.top = `${Math.min(maxTop, Math.max(0, top))}px`;
    host.style.right = 'auto';
    host.style.bottom = 'auto';
  };
  let suppressCollapsedClick = false;
  const makeDraggable = (handle, shouldIgnore) => {
    let drag = null;
    handle.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || (shouldIgnore && shouldIgnore(event))) return;
      const rect = host.getBoundingClientRect();
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        left: rect.left,
        top: rect.top,
        moved: false
      };
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      const deltaX = event.clientX - drag.startX;
      const deltaY = event.clientY - drag.startY;
      if (Math.abs(deltaX) + Math.abs(deltaY) < 3) return;
      drag.moved = true;
      if (handle === collapsed) suppressCollapsedClick = true;
      setPosition(drag.left + deltaX, drag.top + deltaY);
      event.preventDefault();
    });
    const stopDragging = (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      const moved = drag.moved;
      drag = null;
      if (handle === collapsed && moved) {
        window.setTimeout(() => { suppressCollapsedClick = false; }, 0);
      }
    };
    handle.addEventListener('pointerup', stopDragging);
    handle.addEventListener('pointercancel', stopDragging);
  };
  makeDraggable(heading, (event) => close.contains(event.target));
  makeDraggable(collapsed);
  window.addEventListener('resize', () => {
    const rect = host.getBoundingClientRect();
    setPosition(rect.left, rect.top);
  });
  const updateCount = () => {
    chrome.storage.local.get(['ttdData'], (result) => {
      const error = chrome.runtime.lastError;
      if (error) {
        detail.textContent = 'Could not read saved profiles.';
        setStatus(error.message, true);
        fillButton.disabled = true;
        return;
      }
      const saved = result.ttdData && typeof result.ttdData === 'object' ? result.ttdData : {};
      const { pilgrims } = getSavedAutofillData(saved);
      const selectedCount = pilgrims.length;
      detail.textContent = selectedCount
        ? `${selectedCount} selected pilgrim${selectedCount === 1 ? '' : 's'} ready. Review all filled details before continuing.`
        : 'No pilgrims selected yet. Add details to use autofill.';
      fillButton.disabled = selectedCount === 0;
    });
  };

  close.addEventListener('click', () => {
    panel.hidden = true;
    collapsed.hidden = false;
    const rect = host.getBoundingClientRect();
    setPosition(rect.left, rect.top);
  });
  collapsed.addEventListener('click', () => {
    if (suppressCollapsedClick) return;
    collapsed.hidden = true;
    panel.hidden = false;
    const rect = host.getBoundingClientRect();
    setPosition(rect.left, rect.top);
  });
  manageButton.addEventListener('click', () => {
    manageButton.disabled = true;
    setStatus('Opening your assistant…', false);
    chrome.runtime.sendMessage({ type: 'TTD_ASSIST_OPEN' }, (response) => {
      const error = chrome.runtime.lastError;
      if (error) {
        setStatus(`Could not open assistant: ${error.message}`, true);
        manageButton.disabled = false;
        return;
      }
      if (!response || !response.ok) {
        setStatus(response && response.message ? response.message : 'Could not open assistant.', true);
        manageButton.disabled = false;
        return;
      }
      setStatus('Assistant opened in a new tab.', false);
      manageButton.disabled = false;
    });
  });
  fillButton.addEventListener('click', () => {
    fillButton.disabled = true;
    setStatus('Filling matching empty fields…', false);
    chrome.storage.local.get(['ttdData'], async (result) => {
      const storageError = chrome.runtime.lastError;
      if (storageError) {
        setStatus(`Could not read saved details: ${storageError.message}`, true);
        fillButton.disabled = false;
        return;
      }
      const saved = result.ttdData && typeof result.ttdData === 'object' ? result.ttdData : {};
      const { pilgrims, generalDetails } = getSavedAutofillData(saved);
      if (pilgrims.length === 0) {
        setStatus('Select at least one pilgrim in the assistant first.', true);
        fillButton.disabled = false;
        updateCount();
        return;
      }
      try {
        const filled = await fillForm(pilgrims, generalDetails);
        undoButton.hidden = lastFillLog.size === 0;
        if (filled === 0) {
          setStatus('No empty supported fields were found. Check the form or enter details manually.', true);
        } else {
          setStatus(`Filled ${filled} field${filled === 1 ? '' : 's'}. Nothing was submitted.`, false);
        }
      } catch (error) {
        setStatus(`Could not fill the form: ${error.message}`, true);
      } finally {
        fillButton.disabled = false;
      }
    });
  });

  undoButton.addEventListener('click', async () => {
    undoButton.disabled = true;
    try {
      const restored = await undoLastFill();
      undoButton.hidden = true;
      setStatus(restored ? `Restored ${restored} field${restored === 1 ? '' : 's'}.` : 'Nothing to undo.', false);
    } finally {
      undoButton.disabled = false;
    }
  });

  document.documentElement.appendChild(host);
  const initialPosition = host.getBoundingClientRect();
  setPosition(initialPosition.left, initialPosition.top);
  updateCount();

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes.ttdData) updateCount();
    });
  }
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== 'TTD_ASSIST_FILL') return false;
  if (!Array.isArray(message.pilgrims) || message.pilgrims.length === 0) {
    sendResponse({ ok: false, message: 'Select at least one pilgrim first.' });
    return false;
  }

  const pilgrims = message.pilgrims.filter((person) => person && typeof person === 'object');
  const generalDetails = message.generalDetails && typeof message.generalDetails === 'object'
    ? message.generalDetails
    : {};
  void fillForm(pilgrims, generalDetails)
    .then((filled) => {
      if (filled === 0) {
        sendResponse({
          ok: false,
          message: 'No empty supported fields were found. Check the form or enter details manually.'
        });
        return;
      }
      sendResponse({ ok: true, filled });
    })
    .catch((error) => {
      sendResponse({ ok: false, message: `Could not fill the form: ${error.message}` });
    });
  return true;
});

if (window === window.top) {
  if (document.documentElement) mountAutofillPrompt();
  else document.addEventListener('DOMContentLoaded', mountAutofillPrompt, { once: true });
}
})();
