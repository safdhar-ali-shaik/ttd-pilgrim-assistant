if (new URLSearchParams(window.location.search).get('view') === 'full') {
  document.body.classList.add('full-page');
}

document.addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);
  const profileForm = $('profile-form');
  const profileFields = {
    name: $('p-name'),
    age: $('p-age'),
    gender: $('p-gender'),
    identityType: $('p-id-type'),
    identityNumber: $('p-id-number'),
    country: $('p-country'),
    passportNumber: $('p-passport'),
    visaDetails: $('p-visa'),
    address: $('p-address')
  };
  const generalFields = {
    email: $('g-email'),
    phone: $('g-phone'),
    city: $('g-city'),
    state: $('g-state'),
    country: $('g-country'),
    postalCode: $('g-postal'),
    gothram: $('g-gothram')
  };
  let data = {
    version: 1,
    pilgrims: [],
    groups: [],
    activeGroupId: '',
    selectedPilgrimIds: [],
    generalDetails: {}
  };
  let alertSettings = { enabled: false, services: [] };
  let preferences = { theme: 'light' };
  let availableAlertServices = [];
  let editingId = null;
  const alertServicesUrl = 'https://ttdevasthanams.ap.gov.in/cms/api/universal-sub-headers?populate[0]=nestedLinks.image&populate[1]=nestedLinks.subservices.image&populate[2]=moreServices';
  const alertUpdatesUrl = 'https://ttdevasthanams.ap.gov.in/cms/api/universal-latest-updates?populate=*';

  const showStatus = (message, kind) => {
    const status = $('status');
    status.textContent = message;
    status.dataset.kind = kind || '';
  };

  const showAlertStatus = (message, kind) => {
    const status = $('alert-status');
    status.textContent = message;
    status.dataset.kind = kind || '';
  };

  const buildAlertServices = (payload) => {
    if (!payload || !Array.isArray(payload.data)) {
      throw new Error('The official TTD service list has an unexpected format.');
    }
    const section = payload.data.find((item) =>
      item.attributes && item.attributes.Title === 'Online Services'
    );
    if (!section || !Array.isArray(section.attributes.nestedLinks)) {
      throw new Error('Could not find booking services on the official TTD portal.');
    }

    const bookingTerms = /darshan|seva|accommodation|homam|kalyana|srivani/i;
    const excludedTerms = /magazine|hundi|donation|trust|temples|products|lease|rental/i;
    const services = [];
    section.attributes.nestedLinks.forEach((service) => {
      if (!service || !service.deeplink) return;
      const serviceTitle = String(service.title || '').replace(/\s+/g, ' ').trim();
      const isSrivani = /srivani/i.test(serviceTitle);
      const displayTitle = isSrivani ? 'Srivani Darshan & Accommodation' : serviceTitle;
      if (service.is_internal_service !== true && !isSrivani) return;
      if (!service.deeplink.startsWith('/') && !isSrivani) return;
      const subs = service.subservices && Array.isArray(service.subservices.data)
        ? service.subservices.data
        : [];
      const choices = subs.length
        ? subs.map((sub) => ({
          id: `${service.id}-${sub.id}`,
          label: `${displayTitle} — ${String(sub.attributes && sub.attributes.title || '').replace(/\s+/g, ' ').trim()}`,
          serviceName: serviceTitle,
          subserviceName: String(sub.attributes && sub.attributes.title || '').replace(/\s+/g, ' ').trim(),
          deeplink: sub.attributes && sub.attributes.redirect_route || service.deeplink
        }))
        : [{
          id: String(service.id),
          label: displayTitle,
          serviceName: serviceTitle,
          subserviceName: '',
          deeplink: service.deeplink
        }];

      choices.forEach((choice) => {
        const label = choice.label.trim();
        if (!label || !bookingTerms.test(label) || (excludedTerms.test(label) && !/srivani/i.test(label))) return;
        if (!services.some((item) => item.id === String(choice.id))) {
          services.push({ ...choice, id: String(choice.id), label });
        }
      });
    });
    if (services.length === 0) {
      throw new Error('No booking services were found on the official TTD portal.');
    }
    return services;
  };

  const addReleaseCategories = (services, payload) => {
    if (!payload || !Array.isArray(payload.data)) return services;
    const updates = payload.data.flatMap((section) =>
      section && section.attributes && Array.isArray(section.attributes.update)
        ? section.attributes.update
        : []
    );
    const result = services.slice();
    updates.forEach((update) => {
      if (!update || typeof update.cta !== 'string' || typeof update.data !== 'string' ||
          !/will\s+be\s+(?:available|released)|available\s+for\s+booking/i.test(update.data)) return;
      const label = update.cta.replace(/\s+/g, ' ').trim();
      const releaseText = `${label} ${update.data}`;
      if (!label || !/darshan|seva|accommodation|homam|kalyana|srivani|senior|physically challenged|local temples|trust|scheme/i.test(releaseText)) return;
      const normalizedLabel = label.toLowerCase().replace(/[^a-z0-9]/g, '');
      const alreadyListed = result.some((service) => {
        const existing = `${service.label} ${service.serviceName}`.toLowerCase().replace(/[^a-z0-9]/g, '');
        return existing.includes(normalizedLabel) || normalizedLabel.includes(existing) ||
          (/srivani/.test(normalizedLabel) && /srivani/.test(existing)) ||
          (/seniorcitizen|physicallychallenged/.test(normalizedLabel) && /differentlyabled|seniorcitizen/.test(existing)) ||
          (/virtualseva/.test(normalizedLabel) && /onlinesevas/.test(existing));
      });
      if (!alreadyListed) {
        result.push({
          id: `release-${update.id}`,
          label,
          serviceName: label,
          subserviceName: ''
        });
      }
    });
    return result;
  };

  const renderAlertServices = () => {
    const list = $('alert-service-list');
    list.replaceChildren();
    const selectedIds = new Set(alertSettings.services.map((service) => service.id));
    availableAlertServices.forEach((service) => {
      const label = document.createElement('label');
      label.className = 'service-choice';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.serviceId = service.id;
      checkbox.checked = selectedIds.has(service.id);
      const text = document.createElement('span');
      text.textContent = service.label;
      label.append(checkbox, text);
      list.appendChild(label);
    });
  };

  const loadAlertServices = async () => {
    const refreshButton = $('refresh-alert-services');
    refreshButton.disabled = true;
    showAlertStatus('Loading the current service list from TTD…');
    try {
      const [serviceResult, updatesResult] = await Promise.allSettled([
        fetch(alertServicesUrl, { cache: 'no-store', credentials: 'omit' }),
        fetch(alertUpdatesUrl, { cache: 'no-store', credentials: 'omit' })
      ]);
      if (serviceResult.status === 'rejected') throw serviceResult.reason;
      const serviceResponse = serviceResult.value;
      if (!serviceResponse.ok) throw new Error(`TTD returned HTTP ${serviceResponse.status} for the service list.`);
      availableAlertServices = buildAlertServices(await serviceResponse.json());
      if (updatesResult.status === 'fulfilled' && updatesResult.value.ok) {
        availableAlertServices = addReleaseCategories(availableAlertServices, await updatesResult.value.json());
      } else {
        const reason = updatesResult.status === 'rejected'
          ? updatesResult.reason.message
          : `TTD returned HTTP ${updatesResult.value.status}.`;
        showAlertStatus(`Loaded services, but could not load current release categories: ${reason}`, 'error');
      }
      renderAlertServices();
      if (updatesResult.status === 'fulfilled' && updatesResult.value.ok) {
        showAlertStatus(`${availableAlertServices.length} booking services loaded from TTD.`);
      }
    } catch (error) {
      showAlertStatus(`Could not load TTD services: ${error.message}`, 'error');
    } finally {
      refreshButton.disabled = false;
    }
  };

  const sendRuntimeMessage = (message) => new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else if (!response || !response.ok) {
        reject(new Error(response && response.message ? response.message : 'The notification settings could not be saved.'));
      } else resolve(response);
    });
  });

  const normalizeAlertSettings = (value) => {
    const services = value && Array.isArray(value.services) ? value.services : [];
    return {
      enabled: Boolean(value && value.enabled),
      services: services
        .filter((service) => service && typeof service.id === 'string' && typeof service.label === 'string')
        .map((service) => ({
          id: service.id,
          label: service.label,
          serviceName: toStringValue(service.serviceName),
          subserviceName: toStringValue(service.subserviceName)
        }))
    };
  };

  const getLocal = (keys) => new Promise((resolve, reject) => {
    chrome.storage.local.get(keys, (result) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(result);
    });
  });

  const setLocal = (values) => new Promise((resolve, reject) => {
    chrome.storage.local.set(values, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });

  const removeLocal = (keys) => new Promise((resolve, reject) => {
    chrome.storage.local.remove(keys, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });

  const makeId = () => `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const toStringValue = (value) => typeof value === 'string' ? value : '';
  const normalizeGeneral = (value) => {
    const normalized = {};
    for (const key of Object.keys(generalFields)) {
      normalized[key] = toStringValue(value && value[key]);
    }
    return normalized;
  };

  const normalizeData = (value) => {
    const source = value && typeof value === 'object' ? value : {};
    const pilgrims = Array.isArray(source.pilgrims) ? source.pilgrims : [];
    const normalizedPilgrims = pilgrims
      .filter((person) => person && typeof person === 'object')
      .map((person) => ({
        id: toStringValue(person.id) || makeId(),
        name: toStringValue(person.name),
        age: toStringValue(person.age),
        gender: toStringValue(person.gender),
        identityType: toStringValue(person.identityType),
        identityNumber: toStringValue(person.identityNumber || person.idNumber),
        country: toStringValue(person.country),
        passportNumber: toStringValue(person.passportNumber),
        visaDetails: toStringValue(person.visaDetails),
        address: toStringValue(person.address)
      }));
    const groups = Array.isArray(source.groups) ? source.groups : [];
    const normalizedGroups = groups
      .filter((group) => group && typeof group === 'object')
      .map((group) => ({
        id: toStringValue(group.id) || makeId(),
        name: toStringValue(group.name),
        pilgrimIds: Array.isArray(group.pilgrimIds)
          ? group.pilgrimIds.filter((id) => typeof id === 'string')
          : [],
        generalDetails: normalizeGeneral(group.generalDetails)
      }));
    const selected = Array.isArray(source.selectedPilgrimIds)
      ? source.selectedPilgrimIds.filter((id) => typeof id === 'string')
      : [];
    return {
      version: 1,
      pilgrims: normalizedPilgrims,
      groups: normalizedGroups,
      activeGroupId: normalizedGroups.some((group) => group.id === source.activeGroupId)
        ? source.activeGroupId
        : '',
      selectedPilgrimIds: selected.filter((id) => normalizedPilgrims.some((person) => person.id === id)),
      generalDetails: normalizeGeneral(source.generalDetails)
    };
  };

  const populateGeneral = () => {
    for (const [key, input] of Object.entries(generalFields)) {
      input.value = data.generalDetails[key] || '';
    }
  };

  const saveData = async (message) => {
    await setLocal({ ttdData: data });
    renderPilgrims();
    renderGroups();
    if (message) showStatus(message, 'success');
  };

  const renderReadiness = () => {
    const list = $('readiness-list');
    list.replaceChildren();
    if (data.pilgrims.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'subtle';
      empty.textContent = 'Add a pilgrim to see which core details are still missing.';
      list.appendChild(empty);
      return;
    }

    data.pilgrims.forEach((person) => {
      const missing = [];
      if (!person.name.trim()) missing.push('name');
      if (!String(person.age || '').trim()) missing.push('age');
      if (!person.gender) missing.push('gender');
      if (!person.identityType) missing.push('Photo ID Proof');
      if (!(person.identityNumber || person.passportNumber).trim()) missing.push('Photo ID Number');

      const row = document.createElement('div');
      row.className = 'readiness-row';
      const info = document.createElement('div');
      info.className = 'readiness-person';
      const name = document.createElement('strong');
      name.textContent = person.name || 'Unnamed pilgrim';
      const details = document.createElement('div');
      details.className = 'readiness-missing';
      details.textContent = missing.length ? `Missing: ${missing.join(', ')}` : 'Core details are filled in.';
      info.append(name, details);

      const state = document.createElement('span');
      state.className = `readiness-state${missing.length ? ' incomplete' : ''}`;
      state.textContent = missing.length ? 'Review' : 'Complete';
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'small';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', `Edit ${person.name || 'pilgrim'} details`);
      edit.addEventListener('click', () => openEditor(person));
      row.append(info, state, edit);
      list.appendChild(row);
    });
  };

  const applyTheme = (theme) => {
    preferences.theme = theme === 'dark' ? 'dark' : 'light';
    document.body.dataset.theme = preferences.theme;
    $('theme-select').value = preferences.theme;
  };
  const setThemeMenuOpen = (isOpen) => {
    $('theme-menu').hidden = !isOpen;
    $('theme-toggle').setAttribute('aria-expanded', String(isOpen));
  };

  const renderPilgrims = () => {
    const list = $('pilgrim-list');
    list.replaceChildren();
    $('pilgrim-count').textContent = `${data.pilgrims.length} saved`;
    renderReadiness();
    if (data.pilgrims.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'subtle';
      empty.textContent = 'Add your details once, then select who to include.';
      list.appendChild(empty);
      return;
    }

    data.pilgrims.forEach((person) => {
      const row = document.createElement('div');
      row.className = 'pilgrim-row';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = data.selectedPilgrimIds.includes(person.id);
      checkbox.setAttribute('aria-label', `Select ${person.name} for autofill`);
      checkbox.addEventListener('change', async () => {
        data.activeGroupId = '';
        if (checkbox.checked) {
          if (!data.selectedPilgrimIds.includes(person.id)) data.selectedPilgrimIds.push(person.id);
        } else {
          data.selectedPilgrimIds = data.selectedPilgrimIds.filter((id) => id !== person.id);
        }
        try {
          await saveData();
        } catch (error) {
          showStatus(`Could not save selection: ${error.message}`, 'error');
        }
      });

      const personInfo = document.createElement('span');
      personInfo.className = 'pilgrim-name';
      personInfo.textContent = person.name || 'Unnamed pilgrim';
      const meta = document.createElement('span');
      meta.className = 'pilgrim-meta';
      meta.textContent = [person.age && `${person.age} years`, person.gender, person.identityType]
        .filter(Boolean).join(' · ');
      personInfo.appendChild(meta);

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'small';
      edit.textContent = 'Edit';
      edit.addEventListener('click', () => openEditor(person));

      const duplicate = document.createElement('button');
      duplicate.type = 'button';
      duplicate.className = 'small';
      duplicate.textContent = 'Copy';
      duplicate.setAttribute('aria-label', `Duplicate ${person.name}`);
      duplicate.addEventListener('click', async () => {
        const copy = { ...person, id: makeId(), name: `${person.name} (copy)`, identityNumber: '', passportNumber: '', visaDetails: '' };
        data.activeGroupId = '';
        data.pilgrims.push(copy);
        data.selectedPilgrimIds.push(copy.id);
        try {
          await saveData('Pilgrim copied. Add the correct ID details before autofilling.');
        } catch (error) {
          showStatus(`Could not copy pilgrim: ${error.message}`, 'error');
        }
      });

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'small danger';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${person.name}`);
      remove.addEventListener('click', async () => {
        data.pilgrims = data.pilgrims.filter((item) => item.id !== person.id);
        data.selectedPilgrimIds = data.selectedPilgrimIds.filter((id) => id !== person.id);
        data.groups = data.groups.map((group) => ({
          ...group,
          pilgrimIds: group.pilgrimIds.filter((id) => id !== person.id)
        }));
        try {
          await saveData('Pilgrim removed.');
        } catch (error) {
          showStatus(`Could not remove pilgrim: ${error.message}`, 'error');
        }
      });

      row.append(checkbox, personInfo, edit, duplicate, remove);
      list.appendChild(row);
    });
  };

  const renderGroups = () => {
    const select = $('group-select');
    select.replaceChildren(new Option('Choose a group', ''));
    data.groups.forEach((group) => select.add(new Option(group.name, group.id)));
    if (data.groups.some((group) => group.id === data.activeGroupId)) select.value = data.activeGroupId;
    $('delete-group').disabled = data.groups.length === 0;
  };

  const activateGroup = async (group) => {
    data.activeGroupId = group ? group.id : '';
    if (group) {
      data.selectedPilgrimIds = group.pilgrimIds.filter((id) => data.pilgrims.some((person) => person.id === id));
      data.generalDetails = { ...group.generalDetails };
      populateGeneral();
    }
    await saveData(group ? `Selected ${group.name}. Review details before autofilling.` : 'Individual pilgrim selection active.');
  };

  const openEditor = (person) => {
    editingId = person ? person.id : null;
    $('profile-form-title').textContent = person ? 'Edit pilgrim' : 'Add a pilgrim';
    for (const [key, input] of Object.entries(profileFields)) {
      input.value = person ? person[key] || '' : '';
    }
    profileForm.hidden = false;
    profileFields.name.focus();
  };

  const readProfileForm = () => {
    const profile = {};
    for (const [key, input] of Object.entries(profileFields)) {
      profile[key] = input.value.trim();
    }
    return profile;
  };

  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const profile = readProfileForm();
    if (!profile.name) {
      showStatus('Enter a pilgrim name before saving.', 'error');
      return;
    }
    if (profile.age && (!Number.isInteger(Number(profile.age)) || Number(profile.age) < 0 || Number(profile.age) > 120)) {
      showStatus('Enter an age between 0 and 120.', 'error');
      return;
    }
    if (editingId) {
      data.pilgrims = data.pilgrims.map((person) => person.id === editingId ? { ...person, ...profile } : person);
    } else {
      const person = { ...profile, id: makeId() };
      data.activeGroupId = '';
      data.pilgrims.push(person);
      data.selectedPilgrimIds.push(person.id);
    }
    profileForm.hidden = true;
    try {
      await saveData(editingId ? 'Pilgrim details updated.' : 'Pilgrim saved and selected.');
    } catch (error) {
      showStatus(`Could not save pilgrim: ${error.message}`, 'error');
    }
    editingId = null;
  });

  $('new-pilgrim').addEventListener('click', () => openEditor(null));
  $('theme-toggle').addEventListener('click', () => {
    const shouldOpen = $('theme-toggle').getAttribute('aria-expanded') !== 'true';
    setThemeMenuOpen(shouldOpen);
    if (shouldOpen) $('theme-select').focus();
  });
  $('theme-control').addEventListener('click', (event) => event.stopPropagation());
  document.addEventListener('click', () => setThemeMenuOpen(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && $('theme-toggle').getAttribute('aria-expanded') === 'true') {
      setThemeMenuOpen(false);
      $('theme-toggle').focus();
    }
  });
  $('open-full-page').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?view=full') }, () => {
      const error = chrome.runtime.lastError;
      if (error) showStatus(`Could not open full page: ${error.message}`, 'error');
    });
  });
  $('cancel-edit').addEventListener('click', () => {
    profileForm.hidden = true;
    editingId = null;
  });

  $('save-general').addEventListener('click', async () => {
    for (const [key, input] of Object.entries(generalFields)) {
      data.generalDetails[key] = input.value.trim();
    }
    if (data.activeGroupId) {
      data.groups = data.groups.map((group) => group.id === data.activeGroupId
        ? { ...group, generalDetails: { ...data.generalDetails } }
        : group);
    }
    try {
      await saveData('General details saved.');
    } catch (error) {
      showStatus(`Could not save general details: ${error.message}`, 'error');
    }
  });

  $('theme-select').addEventListener('change', async () => {
    applyTheme($('theme-select').value);
    try {
      await setLocal({ ttdPreferences: preferences });
      showStatus('Appearance preference saved in this browser.', 'success');
    } catch (error) {
      showStatus(`Could not save appearance preference: ${error.message}`, 'error');
    } finally {
      setThemeMenuOpen(false);
    }
  });

  $('refresh-alert-services').addEventListener('click', loadAlertServices);
  $('save-alert-services').addEventListener('click', async () => {
    const checkedIds = new Set(Array.from(
      $('alert-service-list').querySelectorAll('input[type="checkbox"]:checked'),
      (checkbox) => checkbox.dataset.serviceId
    ));
    const services = availableAlertServices
      .filter((service) => checkedIds.has(service.id))
      .map((service) => ({
        id: service.id,
        label: service.label,
        serviceName: service.serviceName,
        subserviceName: service.subserviceName
      }));
    const saveButton = $('save-alert-services');
    saveButton.disabled = true;
    try {
      const response = await sendRuntimeMessage({ type: 'TTD_ALERTS_SAVE', services });
      alertSettings = normalizeAlertSettings({ enabled: services.length > 0, services });
      showAlertStatus(response.message, 'success');
    } catch (error) {
      showAlertStatus(`Could not save notification settings: ${error.message}`, 'error');
    } finally {
      saveButton.disabled = false;
    }
  });

  $('save-group').addEventListener('click', async () => {
    const name = $('group-name').value.trim();
    const selected = data.pilgrims.filter((person) => data.selectedPilgrimIds.includes(person.id));
    if (!name) {
      showStatus('Enter a name for this group.', 'error');
      return;
    }
    if (selected.length === 0) {
      showStatus('Select at least one pilgrim before saving a group.', 'error');
      return;
    }
    const existing = data.groups.find((group) => group.name.toLowerCase() === name.toLowerCase());
    const group = {
      id: existing ? existing.id : makeId(),
      name,
      pilgrimIds: selected.map((person) => person.id),
      generalDetails: { ...data.generalDetails }
    };
    if (existing) data.groups = data.groups.map((item) => item.id === existing.id ? group : item);
    else data.groups.push(group);
    data.activeGroupId = group.id;
    try {
      await saveData(existing ? `Updated existing group "${group.name}".` : 'Family group saved.');
      $('group-select').value = group.id;
      $('group-name').value = '';
    } catch (error) {
      showStatus(`Could not save group: ${error.message}`, 'error');
    }
  });

  $('group-select').addEventListener('change', async () => {
    const group = data.groups.find((item) => item.id === $('group-select').value);
    try {
      await activateGroup(group);
    } catch (error) {
      showStatus(`Could not select group: ${error.message}`, 'error');
    }
  });

  $('load-group').addEventListener('click', async () => {
    const group = data.groups.find((item) => item.id === $('group-select').value);
    if (!group) {
      showStatus('Choose a saved group first.', 'error');
      return;
    }
    try {
      await activateGroup(group);
    } catch (error) {
      showStatus(`Could not load group: ${error.message}`, 'error');
    }
  });

  $('delete-group').addEventListener('click', async () => {
    const groupId = $('group-select').value;
    if (!groupId) {
      showStatus('Choose a group to delete.', 'error');
      return;
    }
    const wasActive = data.activeGroupId === groupId;
    data.groups = data.groups.filter((group) => group.id !== groupId);
    if (wasActive) data.activeGroupId = '';
    try {
      await saveData(wasActive
        ? 'Family group deleted. Its pilgrims and details remain selected for individual autofill.'
        : 'Family group deleted.');
    } catch (error) {
      showStatus(`Could not delete group: ${error.message}`, 'error');
    }
  });

  const isSupportedTtdUrl = (urlString) => {
    try {
      const url = new URL(urlString);
      if (url.protocol !== 'https:') return false;
      const host = url.hostname.toLowerCase();
      return host === 'tirupatibalaji.ap.gov.in' ||
        host.endsWith('.tirupatibalaji.ap.gov.in') ||
        host === 'ttdevasthanams.ap.gov.in' ||
        host.endsWith('.ttdevasthanams.ap.gov.in');
    } catch (_error) {
      return false;
    }
  };

  const sendFillMessage = (tabId, payload) => new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, payload, (response) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(response);
    });
  });

  const injectContentScript = (tabId) => new Promise((resolve, reject) => {
    if (!chrome.scripting || !chrome.scripting.executeScript) {
      reject(new Error('Scripting API unavailable. Reload the TTD page and try again.'));
      return;
    }
    chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ['content.js']
    }, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });

  $('fill-form').addEventListener('click', () => {
    const group = data.groups.find((item) => item.id === data.activeGroupId);
    const selectedIds = group ? group.pilgrimIds : data.selectedPilgrimIds;
    const selected = data.pilgrims.filter((person) => selectedIds.includes(person.id));
    if (selected.length === 0) {
      showStatus('Select at least one pilgrim to fill.', 'error');
      return;
    }
    const payload = {
      type: 'TTD_ASSIST_FILL',
      pilgrims: selected,
      generalDetails: group ? group.generalDetails : data.generalDetails
    };
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) {
        showStatus('Could not find the active tab.', 'error');
        return;
      }
      if (tab.url && !isSupportedTtdUrl(tab.url)) {
        showStatus('Open a supported TTD booking page, then try again.', 'error');
        return;
      }
      try {
        let response;
        try {
          response = await sendFillMessage(tab.id, payload);
        } catch (_firstError) {
          await injectContentScript(tab.id);
          response = await sendFillMessage(tab.id, payload);
        }
        if (!response || !response.ok) {
          showStatus(response && response.message ? response.message : 'The form could not be filled.', 'error');
          return;
        }
        showStatus(`Filled ${response.filled} field${response.filled === 1 ? '' : 's'}. Review every value; nothing was submitted.`, 'success');
      } catch (error) {
        showStatus(`Could not connect to the TTD page. Refresh the tab and try again. (${error.message})`, 'error');
      }
    });
  });

  const encodeBase64 = (bytes) => {
    let binary = '';
    for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
    return btoa(binary);
  };
  const decodeBase64 = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

  const deriveBackupKey = async (passphrase, salt, iterations = 250000) => {
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  };

  $('export-backup').addEventListener('click', async () => {
    const passphrase = $('backup-passphrase').value;
    if (passphrase.length < 8) {
      showStatus('Set a backup passphrase of at least 8 characters.', 'error');
      return;
    }
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveBackupKey(passphrase, salt);
      const plaintext = new TextEncoder().encode(JSON.stringify({ version: 1, data }));
      const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
      const backup = {
        format: 'ttd-pilgrim-assistant-backup',
        version: 1,
        kdf: 'PBKDF2-SHA-256',
        iterations: 250000,
        salt: encodeBase64(salt),
        iv: encodeBase64(iv),
        ciphertext: encodeBase64(ciphertext)
      };
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ttd-pilgrim-assistant-backup.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('backup-passphrase').value = '';
      showStatus('Encrypted backup downloaded.', 'success');
    } catch (error) {
      showStatus(`Could not export backup: ${error.message}`, 'error');
    }
  });

  $('choose-backup').addEventListener('click', () => $('backup-file').click());
  $('backup-file').addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const passphrase = $('backup-passphrase').value;
    if (file.size > 5 * 1024 * 1024) {
      showStatus('Backup file is too large (maximum 5 MB).', 'error');
      event.target.value = '';
      return;
    }
    if (passphrase.length < 8) {
      showStatus('Enter the backup passphrase first (at least 8 characters).', 'error');
      event.target.value = '';
      return;
    }
    try {
      const backup = JSON.parse(await file.text());
      if (backup.format !== 'ttd-pilgrim-assistant-backup' || backup.version !== 1 ||
          backup.kdf !== 'PBKDF2-SHA-256' ||
          !Number.isInteger(backup.iterations) || backup.iterations < 100000 || backup.iterations > 2000000) {
        throw new Error('Unsupported or invalid backup format.');
      }
      const salt = decodeBase64(backup.salt);
      const iv = decodeBase64(backup.iv);
      const ciphertext = decodeBase64(backup.ciphertext);
      const key = await deriveBackupKey(passphrase, salt, backup.iterations);
      const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
      const parsed = JSON.parse(new TextDecoder().decode(plaintext));
      if (parsed.version !== 1 || !parsed.data || !Array.isArray(parsed.data.pilgrims) || !Array.isArray(parsed.data.groups)) {
        throw new Error('Backup data is incomplete or invalid.');
      }
      data = normalizeData(parsed.data);
      populateGeneral();
      $('backup-passphrase').value = '';
      await saveData('Encrypted backup restored.');
    } catch (error) {
      showStatus(`Could not restore backup: ${error.message}`, 'error');
    }
    event.target.value = '';
  });

  const initialize = async () => {
    try {
      const saved = await getLocal(['ttdData', 'profile', 'family', 'ttdAlertSettings', 'ttdAlertStatus', 'ttdPreferences']);
      const savedTheme = saved.ttdPreferences && saved.ttdPreferences.theme;
      applyTheme(savedTheme);
      alertSettings = normalizeAlertSettings(saved.ttdAlertSettings);
      if (saved.ttdAlertStatus && saved.ttdAlertStatus.message) {
        showAlertStatus(saved.ttdAlertStatus.message, saved.ttdAlertStatus.error ? 'error' : '');
      }
      void loadAlertServices();
      let migratedLegacyData = false;
      if (saved.ttdData && typeof saved.ttdData === 'object') {
        data = normalizeData(saved.ttdData);
      } else {
        migratedLegacyData = true;
        const legacyPilgrims = [];
        if (saved.profile && typeof saved.profile === 'object') {
          legacyPilgrims.push({
            ...saved.profile,
            id: makeId(),
            identityNumber: saved.profile.identityNumber || saved.profile.idNumber
          });
        }
        if (Array.isArray(saved.family)) {
          saved.family.forEach((person) => legacyPilgrims.push({
            ...person,
            id: makeId(),
            identityNumber: person.identityNumber || person.idNumber
          }));
        }
        data.pilgrims = normalizeData({ pilgrims: legacyPilgrims }).pilgrims;
        data.selectedPilgrimIds = data.pilgrims.map((person) => person.id);
      }
      populateGeneral();
      renderPilgrims();
      renderGroups();
      await setLocal({ ttdData: data });
      if (migratedLegacyData) await removeLocal(['profile', 'family']);
      if (data.pilgrims.length) showStatus('Your saved details are stored in this browser.');
    } catch (error) {
      showStatus(`Could not load saved details: ${error.message}`, 'error');
    }
  };

  const setupTabs = () => {
    const tabButtons = Array.from(document.querySelectorAll('[data-tab-target]'));
    const tabPanels = Array.from(document.querySelectorAll('[data-tab-panel]'));
    if (!tabButtons.length || !tabPanels.length) return;
    const activateTab = (target) => {
      tabButtons.forEach((btn) => {
        const active = btn.dataset.tabTarget === target;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      tabPanels.forEach((panel) => {
        panel.hidden = panel.dataset.tabPanel !== target;
      });
    };
    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => activateTab(btn.dataset.tabTarget));
    });
    activateTab('profiles');
  };

  setupTabs();
  const themeToggleBtn = $('theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      const nextTheme = preferences.theme === 'dark' ? 'light' : 'dark';
      applyTheme(nextTheme);
      const menu = $('theme-menu');
      if (menu) menu.hidden = true;
      void setLocal({ ttdPreferences: { ...preferences, theme: nextTheme } });
    }, true);
  }
  initialize();
});
