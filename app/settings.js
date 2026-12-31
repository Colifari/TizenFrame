// Settings screen for the TV remote. Settings.yml (built into config.js) gives the defaults; what is
// changed here is kept in localStorage and wins. This runs before app.js and does not depend on it,
// so the screen still opens when a setting stops the slideshow from working.
(function () {
  'use strict';
  const STORE = 'settings';
  const defaults = window.CONFIG;

  // ---------- fields ----------
  // OK switches a toggle, opens a list, or edits a value. Left and right step through `options`.
  // `empty` is shown when there is no value. `check` returns an error message for a bad value.
  const required = v => v === null && 'A value is needed';
  const color = v => v !== null && !CSS.supports('color', v) && 'Not a colour, use for example #f5deb3';
  const date = v => v !== null && !(/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v)))
    && 'Use year-month-day, for example 2020-01-31';
  const number = (min, max) => v => v !== null && !(v >= min && v <= max) && `Use a number from ${min} to ${max}`;
  const language = v => {
    try { Intl.getCanonicalLocales(v || 'en'); return false; } catch (e) { return 'Use a code such as en or pt-BR'; }
  };
  const latLong = v => {
    if (v === null) return false;
    const parts = v.split(',').map(s => s.trim());
    const ok = parts.length === 2 && parts.every(Boolean) && Math.abs(parts[0]) <= 90 && Math.abs(parts[1]) <= 180;
    return !ok && 'Use latitude, longitude, for example 40.7128, -74.0060';
  };
  const COLORS = ['#f5deb3', '#ffffff', '#000000', '#ffd54f', '#ffab91', '#a5d6a7', '#90caf9', '#ce93d8', '#1a237e'];

  const toggle = (key, label) => ({ key, label, type: 'toggle' });
  const list = (key, label, source, empty) => ({ key, label, type: 'list', source, empty });
  const text = (key, label, more) => ({ key, label, type: 'text', empty: 'Not set', ...more });
  const FIELDS = [
    'Slideshow',
    text('Interval', 'Seconds per photo', { number: true, empty: '45', options: [10, 15, 20, 30, 45, 60, 120, 300, 600], check: number(3, 86400) }),
    text('TransitionDuration', 'Fade, seconds', { number: true, empty: '2', options: [0, 1, 2, 3, 4, 5], check: number(0, 30) }),
    { key: 'Layout', label: 'Portrait photos', type: 'choice', empty: 'One at a time', options: ['splitview', 'single'],
      names: { splitview: 'Side by side', single: 'One at a time' } },
    toggle('ImageZoom', 'Slow zoom'),
    toggle('ImageFill', 'Fill the screen by cropping'),
    'Which photos',
    list('Albums', 'Albums', 'albums', 'All'),
    list('People', 'People', 'people', 'All'),
    list('Tags', 'Tags', 'tags', 'All'),
    list('ExcludedAlbums', 'Never show albums', 'albums', 'None'),
    list('ExcludedPeople', 'Never show people', 'people', 'None'),
    list('ExcludedTags', 'Never show tags', 'tags', 'None'),
    toggle('ShowOnThisDayMemories', 'On this day memories'),
    toggle('ShowBirthdayMemories', 'Birthday photos'),
    toggle('ShowArchived', 'Archived photos'),
    text('ImagesFromDays', 'Only the last days', { number: true, empty: 'Any', options: [null, 7, 30, 90, 365, 730, 1825], check: number(0, 36500) }),
    text('ImagesFromDate', 'Taken from', { date: true, empty: 'Any', check: date }),
    text('ImagesUntilDate', 'Taken until', { date: true, empty: 'Any', check: date }),
    { key: 'Rating', label: 'Rating', type: 'choice', empty: 'Any', options: [null, 1, 2, 3, 4, 5], names: {} },
    'Photo caption',
    toggle('ShowPhotoDate', 'Date'),
    text('PhotoDateFormat', 'Date format', { empty: 'dd.MM.yyyy', options: ['dd.MM.yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'd MMMM yyyy', 'MMMM d, yyyy'] }),
    toggle('ShowImageDesc', 'Description'),
    toggle('ShowAlbumName', 'Albums'),
    toggle('ShowPeopleDesc', 'People'),
    toggle('ShowImageLocation', 'Location'),
    text('ImageLocationFormat', 'Location format', { empty: 'City,State,Country', options: ['City,State,Country', 'City,Country', 'State,Country', 'City', 'Country'] }),
    'Clock and language',
    toggle('ShowClock', 'Clock'),
    text('ClockFormat', 'Time format', { empty: 'HH:mm', options: ['HH:mm', 'HH:mm:ss', 'h:mm a', 'h:mm'] }),
    text('ClockDateFormat', 'Date format', { empty: 'eee, MMM d', options: ['eee, MMM d', 'eee, d MMM', 'eeee, MMMM d', 'eeee, d MMMM', 'dd.MM.yyyy'] }),
    text('Language', 'Language', { empty: 'en', options: ['en', 'de', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'ru', 'uk'], check: language }),
    'Weather',
    text('WeatherLatLong', 'Latitude, longitude', { empty: 'No weather', check: latLong }),
    text('WeatherApiKey', 'OpenWeatherMap key', { secret: true }),
    { key: 'UnitSystem', label: 'Units', type: 'choice', empty: 'Metric', options: ['metric', 'imperial'],
      names: { metric: 'Metric', imperial: 'Imperial' } },
    toggle('ShowWeatherDescription', 'Description'),
    text('WeatherIconUrl', 'Icon address', { empty: 'No icon', options: [null, 'https://openweathermap.org/img/wn/{IconId}.png'] }),
    'Appearance',
    text('PrimaryColor', 'Text colour', { empty: '#f5deb3', options: COLORS, check: color, swatch: true }),
    text('SecondaryColor', 'Shadow colour', { empty: '#000000', options: COLORS, check: color, swatch: true }),
    toggle('AutoContrast', 'Adapt colours to the photo'),
    text('BaseFontSize', 'Text size', { empty: '17px', options: ['13px', '15px', '17px', '19px', '21px', '24px', '28px'],
      check: v => v !== null && !/^\d+(\.\d+)?px$/.test(v) && 'Use pixels, for example 17px' }),
    'Immich server',
    text('ImmichServerUrl', 'Address', { start: 'http://', check: v => required(v) || (!/^https?:\/\/[^/]/.test(v) && 'Start with http:// or https://'),
      clean: v => v.replace(/\/+$/, '') }),
    text('ApiKey', 'API key', { secret: true, check: required }),
  ];

  // ---------- stored values ----------
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let overrides = {};
  try {
    const stored = JSON.parse(localStorage.getItem(STORE)) || {};
    for (const f of FIELDS) {
      if (f.key in stored && (f.type !== 'list' || Array.isArray(stored[f.key]))) overrides[f.key] = stored[f.key];
    }
  } catch (e) {
    console.error('settings', e);
  }
  window.CONFIG = { ...defaults, ...overrides };
  const started = JSON.stringify(window.CONFIG);

  const value = key => key in overrides ? overrides[key] : defaults[key];

  function store(next) {
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
      overrides = next;
      return true;
    } catch (e) {
      console.error('settings', e);
      hint.textContent = 'Could not save: ' + e.message;
      return false;
    }
  }

  // A value equal to the one in Settings.yml is not kept, so later changes there apply again.
  function setValue(key, v) {
    const next = { ...overrides, [key]: v };
    if (same(v, defaults[key])) delete next[key];
    return store(next);
  }

  function display(f) {
    const v = value(f.key);
    if (f.type === 'toggle') return v ? 'On' : 'Off';
    if (f.type === 'list') return v.length ? v.length + ' selected' : f.empty;
    if (v === null || v === '') return f.empty;
    if (f.secret) return '••••••••';
    if (f.date) return String(v).slice(0, 10);
    return f.names && f.names[v] || String(v);
  }

  // ---------- screen ----------
  const make = (tag, className, content) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content) el.textContent = content;
    return el;
  };
  const screen = make('div');
  screen.id = 'settings';
  screen.hidden = true;
  const title = make('h1');
  const listing = make('div', 'rows');
  const editor = make('div', 'editor');
  const input = make('input');
  input.autocomplete = 'off';
  input.spellcheck = false;
  const hint = make('p', 'hint');
  editor.append(input);
  editor.hidden = true;
  screen.append(title, listing, editor, hint);
  document.body.appendChild(screen);

  let rows = [];        // { el, valueEl, draw, ok, step }
  let focus = 0;
  let menuFocus = 0;
  let picker = null;    // the list field being picked from, if any
  let editing = null;   // the text field being edited, if any
  let confirmReset = false;

  function addRow(label, draw, ok, step) {
    const el = make('div', 'row');
    const valueEl = make('span', 'value');
    el.append(make('span', 'label', label), valueEl);
    listing.appendChild(el);
    const row = { el, valueEl, draw, ok, step };
    rows.push(row);
    draw(row);
  }

  function clearRows(heading) {
    title.textContent = heading;
    listing.replaceChildren();
    rows = [];
  }

  function moveTo(i) {
    if (!rows.length) return;
    if (rows[focus]) rows[focus].el.classList.remove('focused');
    focus = Math.max(0, Math.min(rows.length - 1, i));
    rows[focus].el.classList.add('focused');
    rows[focus].el.scrollIntoView({ block: 'center' });
  }

  function showHint() {
    hint.textContent = editing ? 'OK or Done: save     Back: cancel'
      : picker ? 'OK: select or clear     Back: return'
        : 'OK: change     Left / Right: previous or next value     Back: close     ● changed on this TV';
  }

  function drawField(f, row) {
    row.valueEl.textContent = display(f);
    row.el.classList.toggle('changed', f.key in overrides);
    if (f.swatch) {
      const swatch = make('i', 'swatch');
      swatch.style.background = value(f.key) || f.empty;
      row.valueEl.prepend(swatch);
    }
  }

  function step(f, by) {
    if (f.type === 'toggle') return setValue(f.key, !value(f.key));
    if (!f.options) return false;
    const { options } = f;
    // No value counts as its default; a value typed by hand is left for the first or last option.
    const v = value(f.key);
    let i = options.findIndex(o => String(o) === String(v));
    if (i < 0 && v === null) i = options.findIndex(o => String(o) === f.empty);
    i = i < 0 ? (by > 0 ? 0 : options.length - 1) : (i + by + options.length) % options.length;
    return setValue(f.key, options[i]);
  }

  function showMenu() {
    picker = null;
    clearRows('Settings');
    for (const f of FIELDS) {
      if (typeof f === 'string') {
        listing.appendChild(make('h2', '', f));
        continue;
      }
      const change = by => row => { if (step(f, by)) drawField(f, row); };
      const ok = f.type === 'list' ? () => showPicker(f) : f.type === 'text' ? () => edit(f) : change(1);
      addRow(f.label, row => drawField(f, row), ok, f.type !== 'list' && ((row, by) => change(by)(row)));
    }
    listing.appendChild(make('h2', '', 'Reset'));
    addRow('Undo all changes made on this TV',
      row => { row.valueEl.textContent = confirmReset ? 'Press OK again to confirm' : ''; },
      row => {
        if (!confirmReset) {
          confirmReset = true;
          row.draw(row);
          return;
        }
        confirmReset = false;
        if (store({})) rows.forEach(r => r.draw(r));
      });
    showHint();
    moveTo(menuFocus);
  }

  // ---------- picking albums, people and tags ----------
  async function api(path) {
    if (!value('ImmichServerUrl') || !value('ApiKey')) throw new Error('enter the Immich address and API key first');
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 30000);
    try {
      const res = await fetch(value('ImmichServerUrl') + '/api' + path,
        { headers: { 'x-api-key': value('ApiKey') }, signal: abort.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  // Each item has the ID and name that Settings.yml may use, and the one to store. Tags are stored
  // by path because an excluded path also covers the tags below it.
  const SOURCES = {
    async albums() {
      const found = (await Promise.all([api('/albums'), api('/albums?isShared=true')])).flat();
      return [...new Map(found.map(a => [a.id, { id: a.id, name: a.albumName, save: a.id }])).values()];
    },
    async people() {
      const people = [];
      for (let page = 1, more = true; more; page++) {
        const res = await api('/people?size=1000&withHidden=true&page=' + page);
        people.push(...res.people);
        more = res.hasNextPage;
      }
      return people.filter(p => p.name).map(p => ({ id: p.id, name: p.name, save: p.id }));
    },
    async tags() {
      return (await api('/tags')).map(t => ({ id: t.id, name: t.value, save: t.value }));
    },
  };

  async function showPicker(f) {
    menuFocus = focus;
    picker = f;
    clearRows(f.label);
    showHint();
    const message = make('p', 'message', 'Loading…');
    listing.appendChild(message);
    let items;
    try {
      items = await SOURCES[f.source]();
    } catch (e) {
      console.error('settings', e);
      const denied = f.source === 'tags' && e.message === 'HTTP 403';
      message.textContent = denied ? 'The API key needs the tag.read permission' : 'Cannot load the list: ' + e.message;
      return;
    }
    if (picker !== f || !message.isConnected) return; // left while loading
    message.remove();
    items.sort((a, b) => a.name.localeCompare(b.name));
    // Entries that match nothing stop the slideshow, so they are listed first and can be cleared.
    const known = new Set(items.flatMap(i => [i.id, i.name]));
    const missing = value(f.key).filter(v => !known.has(v)).map(v => ({ id: v, name: v, save: v, missing: true }));
    items = missing.concat(items);
    if (!items.length) listing.appendChild(make('p', 'message', 'Nothing here yet in Immich'));
    const matches = i => v => v === i.id || v === i.name;
    for (const i of items) {
      addRow(i.name + (i.missing ? ' (not found)' : ''),
        row => { row.valueEl.textContent = value(f.key).some(matches(i)) ? '✓' : ''; },
        () => {
          const now = value(f.key);
          const next = now.some(matches(i)) ? now.filter(v => !matches(i)(v)) : now.concat(i.save);
          if (setValue(f.key, next)) rows.forEach(r => r.draw(r)); // items can share a name
        });
    }
    moveTo(0);
  }

  // ---------- typing a value ----------
  function edit(f) {
    editing = f;
    const v = value(f.key);
    input.inputMode = f.number ? 'decimal' : 'text';
    // A stored key is never put back on the screen. A new one is visible while it is typed.
    input.value = f.secret || v === null ? f.start || '' : f.date ? String(v).slice(0, 10) : v;
    input.placeholder = f.secret && v ? 'New key (empty: keep the current one)' : f.empty;
    editor.hidden = false;
    showHint();
    input.focus();
  }

  function stopEditing() {
    editing = null;
    input.blur();
    editor.hidden = true;
    showHint();
  }

  function finishEditing() {
    const f = editing;
    const typed = input.value.trim();
    if (f.secret && !typed) return stopEditing();
    let v = typed === '' ? null : typed;
    if (v !== null && f.number) v = Number(v.replace(',', '.'));
    if (v !== null && f.clean) v = f.clean(v);
    const error = f.check && f.check(v);
    if (error) {
      hint.textContent = error;
      return;
    }
    if (!setValue(f.key, v)) return;
    stopEditing();
    rows[focus].draw(rows[focus]);
  }

  // ---------- remote control ----------
  const KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, ESC: 27, BACK: 10009, DONE: 65376, CANCEL: 65385 };

  const needsSetup = () => !value('ImmichServerUrl') || !value('ApiKey');

  // Without a server there is nothing to show yet, so start at the server settings.
  function open() {
    screen.hidden = false;
    menuFocus = needsSetup() ? FIELDS.filter(f => f.key).findIndex(f => f.key === 'ImmichServerUrl') : 0;
    showMenu();
    if (needsSetup()) {
      title.textContent = 'Welcome to TizenFrame';
      hint.textContent = 'Enter the address and API key of your Immich server, then press Back to start.';
    }
  }

  function close() {
    screen.hidden = true;
    // Everything reads the settings at start, so starting again applies them all.
    if (JSON.stringify({ ...defaults, ...overrides }) !== started) location.reload();
  }

  // Runs before the slideshow's own handler and keeps keys from it while the screen is open.
  document.addEventListener('keydown', e => {
    const key = e.keyCode;
    if (screen.hidden) {
      if (key !== KEY.UP && key !== KEY.DOWN) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      open();
      return;
    }
    e.stopImmediatePropagation();
    if (editing) {
      if (key === KEY.OK || key === KEY.DONE) finishEditing();
      else if (key === KEY.BACK || key === KEY.ESC || key === KEY.CANCEL) stopEditing();
      else return; // typing
      e.preventDefault();
      return;
    }
    e.preventDefault();
    const row = rows[focus];
    if (confirmReset && key !== KEY.OK) {
      confirmReset = false;
      row.draw(row);
    }
    switch (key) {
      case KEY.UP: moveTo(focus - 1); break;
      case KEY.DOWN: moveTo(focus + 1); break;
      case KEY.LEFT: if (row && row.step) row.step(row, -1); break;
      case KEY.RIGHT: if (row && row.step) row.step(row, 1); break;
      case KEY.OK: if (row) row.ok(row); break;
      case KEY.BACK: case KEY.ESC: if (picker) showMenu(); else close(); break;
    }
  }, true);

  if (needsSetup()) open();
})();
