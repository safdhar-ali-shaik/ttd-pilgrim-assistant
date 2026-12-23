const fieldPatterns = [
  ['email', /email/],
  ['phone', /mobile|phone|contact.?number/],
  ['postalCode', /postal|zip.?code|pin.?code/],
  ['gothram', /gothram/],
  ['city', /city/],
  ['state', /state|province/],
  ['visaDetails', /visa|oci/],
  ['identityType', /id.?type|identity.?type|proof.?type|photo.?id.?proof|document.?type|passport.?type/],
  ['passportNumber', /passport(?:.?number|.?no\b)?/],
  ['identityNumber', /aadhaar|aadhar|identity.?number|id.?number|id.?no\b|proof.?number|document.?number/],
  ['age', /age/],
  ['gender', /gender|sex/],
  ['country', /country|nationality/],
  ['address', /address/],
  ['name', /pilgrim.?name|full.?name|name/]
];

const controls = () => Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea'))
  .filter((element) => element.type !== 'file' && !element.disabled && element.getAttribute('aria-hidden') !== 'true' &&
    element.getClientRects().length > 0);

const descriptorFor = (element) => {
  const attributes = [
    element.name,
    element.id,
    element.getAttribute('placeholder'),
    element.getAttribute('aria-label'),
    element.getAttribute('formcontrolname'),
    element.getAttribute('autocomplete')
  ];
  if (element.labels) {
    attributes.push(...Array.from(element.labels, (label) => label.textContent));
  }
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    attributes.push(...labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent || ''));
  }
  const parentLabel = element.closest('label');
  if (parentLabel) attributes.push(parentLabel.textContent);
  return attributes.filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
};

const classify = (element) => {
  const descriptor = descriptorFor(element);
  if (/user.?name/.test(descriptor)) return null;
  const match = fieldPatterns.find(([, pattern]) => pattern.test(descriptor));
  return match ? match[0] : null;
};

const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const selectOption = (element, value, category) => {
  const wanted = normalize(value);
  if (!wanted) return false;
  const options = Array.from(element.options);
  const option = options.find((item) => {
    const optionValue = normalize(item.value);
    const optionText = normalize(item.textContent);
    const candidate = `${optionValue} ${optionText}`;
    if (category === 'gender') {
      return optionValue === wanted || optionText === wanted ||
        (wanted === 'male' && (optionValue === 'm' || optionText === 'm')) ||
        (wanted === 'female' && (optionValue === 'f' || optionText === 'f'));
    }
    if (category === 'identityType') {
      if (wanted === 'aadhaar') return /aadhaar|aadhar|uid/.test(candidate);
      if (wanted === 'voterid') return /voter|epic/.test(candidate);
      if (wanted === 'drivinglicence') return /driving|licen[cs]e/.test(candidate);
    }
    return optionValue === wanted || optionText === wanted ||
      optionValue.includes(wanted) || optionText.includes(wanted);
  });
  if (!option) return false;
  element.value = option.value;
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
};

const setControlValue = (element, value, category) => {
  if (!value || String(element.value || '').trim()) return false;
  if (element instanceof HTMLSelectElement) return selectOption(element, value, category);
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
  setter.call(element, String(value));
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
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

const fillForm = (pilgrims, generalDetails) => {
  const pageControls = controls();
  const byCategory = new Map();
  for (const element of pageControls) {
    const category = classify(element);
    if (!category) continue;
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(element);
  }

  let filled = 0;
  for (const [category, elements] of byCategory.entries()) {
    const people = ['email', 'phone', 'city', 'state', 'postalCode', 'gothram'].includes(category)
      ? [pilgrims[0]]
      : pilgrims;
    for (let index = 0; index < Math.min(elements.length, people.length); index += 1) {
      const value = getValue(people[index], generalDetails, category);
      if (setControlValue(elements[index], value, category)) filled += 1;
    }
  }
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
  const manageButton = document.createElement('button');
  manageButton.type = 'button';
  manageButton.className = 'manage';
  manageButton.textContent = 'Manage';
  actions.append(fillButton, manageButton);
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
    chrome.storage.local.get(['ttdData'], (result) => {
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
      const filled = fillForm(pilgrims, generalDetails);
      if (filled === 0) {
        setStatus('No empty supported fields were found. Check the form or enter details manually.', true);
      } else {
        setStatus(`Filled ${filled} field${filled === 1 ? '' : 's'}. Nothing was submitted.`, false);
      }
      fillButton.disabled = false;
    });
  });

  document.documentElement.appendChild(host);
  const initialPosition = host.getBoundingClientRect();
  setPosition(initialPosition.left, initialPosition.top);
  updateCount();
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
  const filled = fillForm(pilgrims, generalDetails);
  if (filled === 0) {
    sendResponse({
      ok: false,
      message: 'No empty supported fields were found. Check the form or enter details manually.'
    });
    return false;
  }
  sendResponse({ ok: true, filled });
  return false;
});

if (document.documentElement) mountAutofillPrompt();
else document.addEventListener('DOMContentLoaded', mountAutofillPrompt, { once: true });
