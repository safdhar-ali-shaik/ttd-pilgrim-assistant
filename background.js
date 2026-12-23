const RELEASE_UPDATES_URL = 'https://ttdevasthanams.ap.gov.in/cms/api/universal-latest-updates?populate=*';
const HOURLY_ALARM = 'ttd-release-check-hourly';
const SETTINGS_KEY = 'ttdAlertSettings';
const STATE_KEY = 'ttdReleaseState';
const STATUS_KEY = 'ttdAlertStatus';
let checkInProgress = false;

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

const clearAlarm = (name) => new Promise((resolve, reject) => {
  chrome.alarms.clear(name, (wasCleared) => {
    const error = chrome.runtime.lastError;
    if (error) reject(new Error(error.message));
    else resolve(wasCleared);
  });
});

const normalizeText = (value) => String(value || '')
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/&nbsp;/gi, ' ')
  .replace(/\u00a0/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const normalizeKey = (value) => normalizeText(value).toLowerCase().replace(/[^a-z0-9]/g, '');

const isBookingReleaseNotice = (text) => {
  if (/(?:have|has)\s+been\s+completed|booking\s+(?:is\s+)?closed|not\s+available\s+for\s+booking/i.test(text)) {
    return false;
  }
  return /will\s+be\s+(?:available|released)|available\s+for\s+booking|bookings?\s+will\s+be\s+available/i.test(text);
};

const parseReleaseTime = (text) => {
  const cleanText = normalizeText(text);
  if (!isBookingReleaseNotice(cleanText)) return null;

  const timeMatch = /\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b/i.exec(cleanText);
  if (!timeMatch) return null;

  const datePattern = /\b(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(20\d{2})\b/g;
  let dateMatch;
  let selectedDateBeforeTime = null;
  let selectedDateAfterTime = null;
  while ((dateMatch = datePattern.exec(cleanText)) !== null) {
    if (dateMatch.index < timeMatch.index) selectedDateBeforeTime = dateMatch;
    else if (!selectedDateAfterTime) selectedDateAfterTime = dateMatch;
  }
  const followingDateIsAdjacent = selectedDateAfterTime &&
    selectedDateAfterTime.index - (timeMatch.index + timeMatch[0].length) <= 24;
  const selectedDate = followingDateIsAdjacent ? selectedDateAfterTime : selectedDateBeforeTime;
  if (!selectedDate) return null;

  let hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2] || 0);
  const day = Number(selectedDate[1]);
  const month = Number(selectedDate[2]);
  const year = Number(selectedDate[3]);
  const period = timeMatch[3].toUpperCase();
  if (hour < 1 || hour > 12 || minute > 59 || day < 1 || day > 31 || month < 1 || month > 12) return null;
  if (period === 'AM' && hour === 12) hour = 0;
  if (period === 'PM' && hour !== 12) hour += 12;

  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() !== month - 1 ||
      calendarDate.getUTCDate() !== day) return null;
  const releaseAt = Date.UTC(year, month - 1, day, hour, minute) - (5 * 60 + 30) * 60 * 1000;
  return releaseAt;
};

const serviceMatches = (service, update) => {
  const cta = normalizeText(update.cta);
  const text = normalizeText(`${update.cta || ''} ${update.data || ''}`);
  const normalizedText = normalizeKey(text);
  const serviceName = service.serviceName || service.label || '';
  const subserviceName = service.subserviceName || '';
  const label = `${serviceName} ${subserviceName} ${service.label || ''}`.toLowerCase();
  const normalizedCta = normalizeKey(cta);

  if (/srivani/.test(label)) return /srivani/i.test(text);
  if (/trust.*scheme|scheme.*donor/.test(label)) {
    return /trust|scheme/i.test(text) && /darshan|accommodation/i.test(text);
  }
  if (/local.?temples/.test(label)) return /local\s+temples/i.test(text);
  if (/differently.?abled|senior.?citizen/.test(label)) {
    return /senior\s+citizen|physically\s+challenged|differently\s+abled/i.test(text);
  }
  if (/seva.?electronic.?dip|seva.?e.?dip/.test(label)) {
    return /seva\s*(?:electronic|e)?\s*[- ]?\s*dip|electronic\s+dip/i.test(text);
  }
  if (/ammavari|tiruchanoor|sri\s*pat/.test(label) && /special.?entry.?darshan/.test(label)) {
    return /ammavari|tiruchanoor|sri\s*pat|padmavathi/i.test(text);
  }
  if (/special.?entry.?darshan/.test(label)) {
    return /special\s+entry\s+darshan/i.test(text) && !/ammavari|tiruchanoor|rs\.?\s*200/i.test(text);
  }
  if (/online.?sevas?|virtual.?participation|virtual.?seva/.test(label)) {
    if (/padmavathi|tiruchanoor|sri\s*pat/.test(subserviceName.toLowerCase())) {
      return /online\s+seva|virtual\s+(?:participation|seva)/i.test(text) &&
        /padmavathi|tiruchanoor|sri\s*pat/i.test(text);
    }
    return /online\s+seva|virtual\s+(?:participation|seva)/i.test(text);
  }
  if (/accommodation/.test(label)) return /accommodation/i.test(text);
  if (/angapradakshinam/.test(label)) return /angapradakshinam/i.test(text);
  if (/arjitha.?sevas?/.test(label)) return /arjitha\s+seva|kalyanam|unjal\s+seva/i.test(text);
  if (/homam|divyanugraha/.test(label)) return /homam|divyanugraha/i.test(text);

  const candidate = normalizeKey(serviceName);
  const subserviceKey = normalizeKey(subserviceName);
  return Boolean((candidate && (normalizedCta.includes(candidate) || normalizedText.includes(candidate))) ||
    (subserviceKey && normalizedCta.includes(subserviceKey)));
};

const getUpdates = (payload) => {
  if (!payload || !Array.isArray(payload.data)) {
    throw new Error('The official TTD release feed returned an unexpected response.');
  }
  return payload.data.flatMap((section) =>
    section && section.attributes && Array.isArray(section.attributes.update)
      ? section.attributes.update.filter((update) => update && typeof update === 'object')
      : []
  );
};

const createReleaseNotification = (event) => new Promise((resolve, reject) => {
  const id = `ttd-release-${encodeURIComponent(event.key)}`;
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: `${event.label} booking opening`,
    message: "TTD's published opening time has arrived. Check the official portal for current availability.",
    priority: 1
  }, () => {
    const error = chrome.runtime.lastError;
    if (error) reject(new Error(error.message));
    else resolve();
  });
});

const saveStatus = async (message, error, checkedAt) => {
  await setLocal({
    [STATUS_KEY]: {
      message,
      error: Boolean(error),
      checkedAt: checkedAt || Date.now()
    }
  });
};

const checkReleaseSchedule = async () => {
  if (checkInProgress) return;
  checkInProgress = true;
  try {
    const stored = await getLocal([SETTINGS_KEY, STATE_KEY]);
    const settings = stored[SETTINGS_KEY];
    if (!settings || !settings.enabled || !Array.isArray(settings.services) || settings.services.length === 0) {
      checkInProgress = false;
      return;
    }

    const now = Date.now();
    const state = stored[STATE_KEY] && typeof stored[STATE_KEY] === 'object' ? stored[STATE_KEY] : {};
    const lastCheckedAt = Number(state.checkedAt || settings.enabledAt || now);
    const sent = Array.isArray(state.sent) ? state.sent : [];
    const sentKeys = new Set(sent);
    const selectedIds = new Set(settings.services.map((service) => service.id));
    const pending = new Map(
      (Array.isArray(state.pending) ? state.pending : [])
        .filter((event) => event && selectedIds.has(event.serviceId))
        .map((event) => [event.key, event])
    );

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let response;
    try {
      response = await fetch(RELEASE_UPDATES_URL, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }
    if (!response.ok) throw new Error(`TTD returned HTTP ${response.status}.`);
    const updates = getUpdates(await response.json());
    const due = new Map();

    settings.services.forEach((service) => {
      const serviceCheckedAt = Math.max(
        lastCheckedAt,
        Number(service.selectedAt || settings.enabledAt || lastCheckedAt)
      );
      updates.forEach((update) => {
        const content = normalizeText(`${update.cta || ''} ${update.data || ''}`);
        const announcementRef = `${service.id}:${update.id}`;
        if (!serviceMatches(service, update)) return;

        if (!isBookingReleaseNotice(content)) {
          if (/(?:have|has)\s+been\s+completed|booking\s+(?:is\s+)?closed|not\s+available\s+for\s+booking/i.test(content)) {
            for (const [key, event] of pending.entries()) {
              if (event.announcementRef === announcementRef) pending.delete(key);
            }
          }
          return;
        }

        const releaseAt = parseReleaseTime(content);
        if (!releaseAt) return;
        for (const [key, event] of pending.entries()) {
          if (event.announcementRef === announcementRef && event.releaseAt !== releaseAt) pending.delete(key);
        }
        const key = `${announcementRef}:${releaseAt}`;
        const event = {
          key,
          announcementRef,
          serviceId: service.id,
          label: service.label,
          releaseAt
        };
        if (releaseAt > now) {
          pending.set(key, event);
        } else if (releaseAt > serviceCheckedAt) {
          due.set(key, event);
        }
      });
    });

    for (const [key, event] of pending.entries()) {
      if (event.releaseAt <= now) {
        due.set(key, event);
        pending.delete(key);
      }
    }

    let sentCount = 0;
    for (const [key, event] of due.entries()) {
      if (sentKeys.has(key)) continue;
      await createReleaseNotification(event);
      sentKeys.add(key);
      sent.push(key);
      sentCount += 1;
    }

    await setLocal({
      [STATE_KEY]: {
        checkedAt: now,
        pending: Array.from(pending.values()),
        sent: sent.slice(-300)
      }
    });
    await saveStatus(
      sentCount
        ? `Checked TTD. Sent ${sentCount} booking-opening notification${sentCount === 1 ? '' : 's'}.`
        : `Checked TTD release notices for ${settings.services.length} selected service${settings.services.length === 1 ? '' : 's'}.`,
      false,
      now
    );
  } catch (error) {
    await saveStatus(`Could not check TTD release notices: ${error.message}`, true);
  } finally {
    checkInProgress = false;
  }
};

const restoreAlertChecks = async () => {
  try {
    const stored = await getLocal([SETTINGS_KEY]);
    const settings = stored[SETTINGS_KEY];
    if (settings && settings.enabled && Array.isArray(settings.services) && settings.services.length) {
      chrome.alarms.create(HOURLY_ALARM, { delayInMinutes: 60, periodInMinutes: 60 });
      void checkReleaseSchedule();
    } else {
      await clearAlarm(HOURLY_ALARM);
    }
  } catch (error) {
    await saveStatus(`Could not restore TTD alert checks: ${error.message}`, true);
  }
};

const saveAlertServices = async (services) => {
  const stored = await getLocal([SETTINGS_KEY]);
  const previous = stored[SETTINGS_KEY];
  const previousServices = new Map(
    previous && previous.enabled && Array.isArray(previous.services)
      ? previous.services.map((service) => [service.id, service])
      : []
  );
  const now = Date.now();
  const cleanServices = Array.isArray(services)
    ? services
      .filter((service) => service && typeof service.id === 'string' &&
        typeof service.label === 'string' && typeof service.serviceName === 'string')
      .map((service) => {
        const id = service.id.slice(0, 100);
        const previousService = previousServices.get(id);
        return {
          id,
          label: service.label.slice(0, 160),
          serviceName: service.serviceName.slice(0, 100),
          subserviceName: typeof service.subserviceName === 'string' ? service.subserviceName.slice(0, 100) : '',
          selectedAt: previousService ? Number(previousService.selectedAt || previous.enabledAt || now) : now
        };
      })
      .slice(0, 40)
    : [];
  const settings = {
    enabled: cleanServices.length > 0,
    services: cleanServices,
    enabledAt: previous && previous.enabled ? previous.enabledAt : now
  };
  await setLocal({ [SETTINGS_KEY]: settings });

  if (settings.enabled) {
    chrome.alarms.create(HOURLY_ALARM, { delayInMinutes: 60, periodInMinutes: 60 });
    await saveStatus('Alerts enabled. Checking the official TTD release schedule now and hourly.', false);
    void checkReleaseSchedule();
    return 'Alerts enabled. The first official check is starting; follow-up checks run hourly.';
  }

  await clearAlarm(HOURLY_ALARM);
  const state = await getLocal([STATE_KEY]);
  const previousState = state[STATE_KEY] && typeof state[STATE_KEY] === 'object' ? state[STATE_KEY] : {};
  await setLocal({
    [STATE_KEY]: {
      checkedAt: Date.now(),
      pending: [],
      sent: Array.isArray(previousState.sent) ? previousState.sent : []
    }
  });
  await saveStatus('Notifications are off. Select one or more services to enable them.', false);
  return 'Notifications are off. Select one or more services to enable them.';
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;

  if (message.type === 'TTD_ASSIST_OPEN') {
    const senderUrl = sender.url ? new URL(sender.url) : null;
    const supportedHosts = [
      'tirupatibalaji.ap.gov.in',
      'ttdevasthanams.ap.gov.in'
    ];
    const isSupportedHost = senderUrl && supportedHosts.some((host) =>
      senderUrl.hostname === host || senderUrl.hostname.endsWith(`.${host}`)
    );
    if (!isSupportedHost) {
      sendResponse({ ok: false, message: 'Open the assistant from a supported TTD booking site.' });
      return false;
    }

    chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?view=full') }, (tab) => {
      const error = chrome.runtime.lastError;
      if (error) {
        sendResponse({ ok: false, message: error.message });
        return;
      }
      sendResponse({ ok: true, tabId: tab.id });
    });
    return true;
  }

  if (message.type === 'TTD_ALERTS_SAVE') {
    void saveAlertServices(message.services)
      .then((status) => sendResponse({ ok: true, message: status }))
      .catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }

  return false;
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === HOURLY_ALARM) void checkReleaseSchedule();
});

chrome.runtime.onStartup.addListener(() => {
  void restoreAlertChecks();
});

chrome.runtime.onInstalled.addListener(() => {
  void restoreAlertChecks();
});
