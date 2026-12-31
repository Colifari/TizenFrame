(function () {
  'use strict';
  const C = window.CONFIG;
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const lang = C.Language || 'en';
  const interval = (Number(C.Interval) || 45) * 1000;
  const fade = (C.TransitionDuration === null ? 2 : Number(C.TransitionDuration)) * 1000;
  const DAY = 86400000;
  const HISTORY = 50;

  // Material Design Icons (Apache 2.0), the same ones ImmichFrame uses.
  const ICONS = {
    date: 'M19,19H5V8H19M16,1V3H8V1H6V3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3H18V1M17,12H12V17H17V12Z',
    description: 'M21,6V8H3V6H21M3,18H12V16H3V18M3,13H21V11H3V13Z',
    album: 'M6,19L9,15.14L11.14,17.72L14.14,13.86L18,19H6M6,4H11V12L8.5,10.5L6,12M18,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V4A2,2 0 0,0 18,2Z',
    people: 'M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z',
    location: 'M12,11.5A2.5,2.5 0 0,1 9.5,9A2.5,2.5 0 0,1 12,6.5A2.5,2.5 0 0,1 14.5,9A2.5,2.5 0 0,1 12,11.5M12,2A7,7 0 0,0 5,9C5,14.25 12,22 12,22C12,22 19,14.25 19,9A7,7 0 0,0 12,2Z',
    memory: 'M13.5,8H12V13L16.28,15.54L17,14.33L13.5,12.25V8M13,3A9,9 0 0,0 4,12H1L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3',
    birthday: 'M11.5,0.5C12,0.75 13,2.4 13,3.5C13,4.6 12.33,5 11.5,5C10.67,5 10,4.85 10,3.75C10,2.65 11,2 11.5,0.5M18.5,9C21,9 23,11 23,13.5C23,15.06 22.21,16.43 21,17.24V23H12L3,23V17.24C1.79,16.43 1,15.06 1,13.5C1,11 3,9 5.5,9H10V6H13V9H18.5M12,16A2.5,2.5 0 0,0 14.5,13.5H16A2.5,2.5 0 0,0 18.5,16A2.5,2.5 0 0,0 21,13.5A2.5,2.5 0 0,0 18.5,11H5.5A2.5,2.5 0 0,0 3,13.5A2.5,2.5 0 0,0 5.5,16A2.5,2.5 0 0,0 8,13.5H9.5A2.5,2.5 0 0,0 12,16Z',
  };

  // ---------- helpers ----------
  const pad = n => String(n).padStart(2, '0');

  // date-fns style tokens. Immich's localDateTime holds local time marked as UTC, hence `utc`.
  function formatDate(d, format, utc) {
    const get = part => utc ? d['getUTC' + part]() : d['get' + part]();
    const name = opts => new Intl.DateTimeFormat(lang, utc ? { ...opts, timeZone: 'UTC' } : opts).format(d);
    const h12 = () => get('Hours') % 12 || 12;
    const tokens = {
      yyyy: () => get('FullYear'), yy: () => pad(get('FullYear') % 100),
      MMMM: () => name({ month: 'long' }), MMM: () => name({ month: 'short' }),
      MM: () => pad(get('Month') + 1), M: () => get('Month') + 1,
      dd: () => pad(get('Date')), d: () => get('Date'),
      eeee: () => name({ weekday: 'long' }), eee: () => name({ weekday: 'short' }),
      HH: () => pad(get('Hours')), H: () => get('Hours'), hh: () => pad(h12()), h: h12,
      mm: () => pad(get('Minutes')), ss: () => pad(get('Seconds')),
      a: () => get('Hours') < 12 ? 'AM' : 'PM',
    };
    return format.replace(/yyyy|yy|MMMM|MMM|MM|M|dd|d|[eE]{4}|[eE]{1,3}|HH|H|hh|h|mm|ss|a/g, t => {
      if (/^e/i.test(t)) t = t.length === 4 ? 'eeee' : 'eee';
      return tokens[t]();
    });
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  async function request(url, options) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 30000);
    try {
      const res = await fetch(url, { ...options, signal: abort.signal });
      if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { status: res.status });
      // Read the body here so the timeout covers it too.
      return (res.headers.get('content-type') || '').includes('json') ? await res.json() : await res.blob();
    } finally {
      clearTimeout(timer);
    }
  }

  function immich(path, body) {
    const headers = { 'x-api-key': C.ApiKey };
    if (body) headers['Content-Type'] = 'application/json';
    return request(C.ImmichServerUrl + '/api' + path,
      { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
  }

  // ---------- choosing photos ----------
  function searchFilter(extra) {
    const q = { type: 'IMAGE', ...extra };
    if (!C.ShowArchived) q.visibility = 'timeline';
    if (C.ImagesFromDays) q.takenAfter = new Date(Date.now() - C.ImagesFromDays * DAY).toISOString();
    else if (C.ImagesFromDate) q.takenAfter = new Date(C.ImagesFromDate).toISOString();
    if (C.ImagesUntilDate) q.takenBefore = new Date(C.ImagesUntilDate).toISOString();
    if (C.Rating !== null) q.rating = C.Rating;
    return q;
  }

  const randomPhotos = (size, extra) => immich('/search/random', { size, ...searchFilter(extra) });

  async function allPeople() {
    const people = [];
    for (let page = 1, more = true; more; page++) {
      const res = await immich('/people?size=1000&withHidden=true&page=' + page);
      people.push(...res.people);
      more = res.hasNextPage;
    }
    return people;
  }

  // Turns names (or IDs) from the settings into IDs. A name that matches nothing is an error:
  // ignoring a misspelt exclusion would show the photos it was meant to hide.
  function findIds(kind, wanted, items, nameOf) {
    return wanted.flatMap(w => {
      const ids = items.filter(i => i.id === w || nameOf(i) === w).map(i => i.id);
      if (!ids.length) throw new Error(kind + ' not found: ' + w);
      return ids;
    });
  }

  const hasExclusions = C.ExcludedAlbums.length + C.ExcludedPeople.length + C.ExcludedTags.length > 0;
  let selection = null;

  // The searches to draw from, with their sizes, and the excluded IDs. Refreshed twice a day.
  async function loadSelection() {
    if (selection && Date.now() - selection.loaded < DAY / 2) return selection;
    const [albums, people, tags] = await Promise.all([
      C.Albums.length + C.ExcludedAlbums.length
        ? Promise.all([immich('/albums'), immich('/albums?isShared=true')]).then(r => r.flat()) : [],
      C.People.length + C.ExcludedPeople.length ? allPeople() : [],
      C.Tags.length ? immich('/tags').catch(e => {
        throw e.status === 403 ? new Error('Tags needs an API key with the tag.read permission') : e;
      }) : [],
    ]);
    const albumIds = list => findIds('album', list, albums, a => a.albumName);
    const personIds = list => findIds('person', list, people, p => p.name);
    const unique = ids => [...new Set(ids)];
    const filters = [
      ...unique(albumIds(C.Albums)).map(id => ({ albumIds: [id] })),
      ...unique(personIds(C.People)).map(id => ({ personIds: [id] })),
      ...unique(findIds('tag', C.Tags, tags, t => t.value)).map(id => ({ tagIds: [id] })),
    ];
    if (!filters.length) filters.push({});
    const sources = await Promise.all(filters.map(async filter =>
      ({ filter, total: (await immich('/search/statistics', searchFilter(filter))).total })));
    selection = {
      loaded: Date.now(),
      sources,
      total: sources.reduce((sum, s) => sum + s.total, 0),
      excludedAlbums: new Set(albumIds(C.ExcludedAlbums)),
      excludedPeople: new Set(personIds(C.ExcludedPeople)),
    };
    return selection;
  }

  // Every photo gets a similar chance, so big albums are drawn from more often than small ones.
  async function selectedPhotos(size) {
    const { sources, total } = await loadSelection();
    const counts = sources.map(() => 0);
    for (let n = 0; n < size && total > 0; n++) {
      let r = Math.random() * total;
      const i = sources.findIndex(s => (r -= s.total) < 0);
      counts[i < 0 ? sources.length - 1 : i]++;
    }
    const lists = await Promise.all(sources.map((s, i) => counts[i] ? randomPhotos(counts[i], s.filter) : []));
    return lists.flat();
  }

  // Details and albums of a photo. With exclusions set, failures are passed on so that an
  // unchecked photo is never shown.
  async function loadDetails(photo) {
    if (photo.details) return photo.details;
    let complete = true;
    const fallback = value => e => {
      if (hasExclusions) throw e;
      complete = false;
      return value;
    };
    const [asset, albums] = await Promise.all([
      immich('/assets/' + photo.id).catch(fallback(photo)),
      C.ShowAlbumName || C.ExcludedAlbums.length
        ? immich('/albums?assetId=' + photo.id).catch(fallback([])) : [],
    ]);
    const details = { asset, albums };
    if (complete) photo.details = details;
    return details;
  }

  async function isAllowed(photo) {
    if (!hasExclusions) return true;
    let details;
    try {
      details = await loadDetails(photo);
    } catch (e) {
      if (e.status >= 400 && e.status < 500) return false; // photo is gone or not readable
      throw e;
    }
    const { excludedAlbums, excludedPeople } = await loadSelection();
    const tagged = t => C.ExcludedTags.some(x => t.id === x || t.value === x || t.value.startsWith(x + '/'));
    return !details.albums.some(a => excludedAlbums.has(a.id))
      && !(details.asset.people || []).some(p => excludedPeople.has(p.id))
      && !(details.asset.tags || []).some(tagged);
  }

  let queue = [];
  let special = { day: '', photos: [] };

  // On-this-day and birthday photos, loaded once a day. Failure here must not stop the slideshow.
  async function specialPhotos() {
    const now = new Date();
    const day = formatDate(now, 'yyyy-MM-dd');
    if (special.day === day) return special.photos;
    let photos = [];
    try {
      if (C.ShowOnThisDayMemories) {
        const memories = await immich('/memories?type=on_this_day&for=' + day);
        for (const m of memories) {
          const years = now.getFullYear() - m.data.year;
          const note = years + (years === 1 ? ' year ago' : ' years ago');
          photos.push(...m.assets
            .filter(a => a.type === 'IMAGE' && (C.ShowArchived || !a.isArchived))
            .map(a => ({ ...a, note, noteIcon: 'memory' })));
        }
      }
      if (C.ShowBirthdayMemories) {
        for (const p of await allPeople()) {
          if (p.isHidden || !p.birthDate || p.birthDate.slice(5, 10) !== day.slice(5)) continue;
          const found = await randomPhotos(20, { personIds: [p.id] });
          photos.push(...found.map(a => ({ ...a, note: p.name, noteIcon: 'birthday' })));
        }
      }
      special = { day, photos: shuffle(photos) };
    } catch (e) {
      console.error('memories', e);
    }
    return photos;
  }

  // About one photo in five is a memory, when there are any today.
  async function refill() {
    const [random, memories] = await Promise.all([selectedPhotos(40), specialPhotos()]);
    const batch = random.concat(memories.splice(0, 10));
    if (!batch.length) throw new Error('no photos match the settings');
    // Avoid what is already waiting and, unless the selection is tiny, what was shown recently.
    const waiting = new Set(queue.map(a => a.id));
    const unique = batch.filter(a => !waiting.has(a.id) && waiting.add(a.id));
    const shown = new Set(history.flat().map(a => a.id));
    const fresh = unique.filter(a => !shown.has(a.id));
    queue = queue.concat(shuffle(fresh.length ? fresh : unique));
  }

  // Removes and returns the first waiting photo that passes the test and is not excluded.
  async function take(test) {
    for (;;) {
      const i = queue.findIndex(test);
      if (i < 0) return null;
      const [photo] = queue.splice(i, 1);
      if (await isAllowed(photo)) return photo;
    }
  }

  const isPortrait = a => a.height > a.width;

  async function nextSlide() {
    let first = await take(() => true);
    for (let tries = 0; !first; tries++) {
      if (tries === 5) throw new Error('no photos match the settings');
      await refill();
      first = await take(() => true);
    }
    if (C.Layout !== 'splitview' || !isPortrait(first)) return [first];
    const partner = a => isPortrait(a) && a.id !== first.id;
    let second = await take(partner);
    if (!second) {
      await refill().catch(e => console.error('refill', e));
      second = await take(partner);
    }
    return second ? [first, second] : [first];
  }

  // ---------- building a slide ----------
  async function captionLines(photo) {
    // Memories come without EXIF or people, so details are always read per photo.
    const { asset, albums } = await loadDetails(photo);
    const exif = asset.exifInfo || {};
    const lines = [];
    const add = (icon, text) => { if (text && text.trim()) lines.push({ icon, text }); };
    add(photo.noteIcon, photo.note);
    if (C.ShowPhotoDate && asset.localDateTime) {
      add('date', formatDate(new Date(asset.localDateTime), C.PhotoDateFormat || 'dd.MM.yyyy', true));
    }
    if (C.ShowImageDesc) add('description', exif.description);
    if (C.ShowAlbumName) add('album', albums.map(a => a.albumName).join(', '));
    if (C.ShowPeopleDesc) {
      add('people', (asset.people || []).filter(p => p.name && !p.isHidden).map(p => p.name).join(', '));
    }
    if (C.ShowImageLocation) {
      add('location', (C.ImageLocationFormat || 'City,State,Country').split(',')
        .map(k => exif[k.trim().toLowerCase()]).filter(Boolean).join(', '));
    }
    return lines;
  }

  function captionLine({ icon, text }) {
    const div = document.createElement('div');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ICONS[icon]);
    svg.appendChild(path);
    const span = document.createElement('span');
    span.textContent = text;
    div.append(svg, span);
    return div;
  }

  // Centre of the first named face as fractions of the photo, or null.
  async function faceCentre(photo) {
    if (!C.ImageZoom) return null;
    const faces = await immich('/faces?id=' + photo.id).catch(() => []);
    const f = faces.find(x => x.person && x.person.name && x.imageWidth && x.imageHeight);
    return f ? {
      x: (f.boundingBoxX1 + f.boundingBoxX2) / 2 / f.imageWidth,
      y: (f.boundingBoxY1 + f.boundingBoxY2) / 2 / f.imageHeight,
    } : null;
  }

  // Sizes the photo's frame, then zooms the photo inside it: 30% in or out at random,
  // around the face when there is one (as ImmichFrame does).
  function layoutPhoto(img, face, panelWidth, panelHeight) {
    const scale = Math[C.ImageFill ? 'max' : 'min'](panelWidth / img.naturalWidth, panelHeight / img.naturalHeight);
    const width = img.naturalWidth * scale;
    const height = img.naturalHeight * scale;
    const frameWidth = Math.min(panelWidth, width);
    const frameHeight = Math.min(panelHeight, height);
    img.parentNode.style.width = frameWidth + 'px';
    img.parentNode.style.height = frameHeight + 'px';

    const zoomIn = Math.random() < 0.5;
    img.style.setProperty('--from', zoomIn ? 1 : 1.3);
    img.style.setProperty('--to', zoomIn ? 1.3 : 1);
    if (!face) return;
    // With ImageFill the frame crops the photo, so convert from photo to frame coordinates.
    const along = (f, photo, frame) =>
      Math.min(frame, Math.max(0, frame / 2 + (f - 0.5) * photo)) + 'px';
    img.style.transformOrigin = along(face.x, width, frameWidth) + ' ' + along(face.y, height, frameHeight);
  }

  async function buildPanel(photo) {
    const [blob, lines, face] = await Promise.all([
      immich('/assets/' + photo.id + '/thumbnail?size=preview'),
      captionLines(photo),
      faceCentre(photo),
    ]);
    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.dataset.id = photo.id;
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    try {
      await img.decode();
    } catch (e) {
      URL.revokeObjectURL(img.src);
      throw e;
    }
    if (!C.ImageFill) {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 9;
      canvas.getContext('2d').drawImage(img, 0, 0, 16, 9);
      panel.appendChild(canvas);
    }
    const frame = document.createElement('div');
    frame.className = 'frame';
    frame.appendChild(img);
    panel.appendChild(frame);
    const caption = document.createElement('div');
    caption.className = 'caption';
    caption.append(...lines.map(captionLine));
    panel.appendChild(caption);
    return { panel, img, face };
  }

  const release = el => el.querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src));

  async function buildSlide(photos) {
    const results = await Promise.allSettled(photos.map(buildPanel));
    const panels = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    if (!panels.length) throw results[0].reason; // one good half is still worth showing
    const el = document.createElement('div');
    el.className = panels.length > 1 ? 'slide split' : 'slide';
    for (const { panel, img, face } of panels) {
      layoutPhoto(img, face, window.innerWidth / panels.length, window.innerHeight);
      el.appendChild(panel);
    }
    return { photos, el };
  }

  // ---------- automatic contrast ----------
  // The slide is redrawn at a tenth of its size to measure the brightness behind each text block.
  const SAMPLE = 0.1;
  const sampler = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

  // Dark text is unreadable below this contrast; it may be so in at most this share of its area.
  const MIN_DARK_CONTRAST = 30;
  const MAX_UNREADABLE = 0.15;
  // How much more contrast than light text it needs on average.
  const DARK_MARGIN = 15;

  // WCAG relative luminance, 0 to 1.
  function luminance(r, g, b) {
    const linear = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  }

  // Perceived contrast, 0 to about 100, after APCA. The simpler WCAG ratio overrates black text
  // on mid-tones, which made it win on asphalt, foliage and the blurred borders.
  function contrast(text, background) {
    const soften = y => y < 0.022 ? y + (0.022 - y) ** 1.414 : y;
    const t = soften(text);
    const b = soften(background);
    return 114 * Math.abs(b > t ? b ** 0.56 - t ** 0.57 : b ** 0.65 - t ** 0.62);
  }

  // Lets the canvas parse the colour, so any CSS colour works in the settings.
  function colorLuminance(color) {
    sampler.fillStyle = color;
    sampler.fillRect(0, 0, 1, 1);
    return luminance(...sampler.getImageData(0, 0, 1, 1).data);
  }
  // Measured once, before drawSample scales the canvas.
  const primary = colorLuminance(C.PrimaryColor || '#f5deb3');
  const secondary = colorLuminance(C.SecondaryColor || '#000000');

  function drawSample(slide) {
    sampler.canvas.width = Math.ceil(window.innerWidth * SAMPLE);
    sampler.canvas.height = Math.ceil(window.innerHeight * SAMPLE);
    sampler.scale(SAMPLE, SAMPLE);
    sampler.fillStyle = '#000';
    sampler.fillRect(0, 0, window.innerWidth, window.innerHeight);
    for (const panel of slide.querySelectorAll('.panel')) {
      const blur = panel.querySelector('canvas');
      if (blur) {
        const p = panel.getBoundingClientRect();
        sampler.globalAlpha = Number(getComputedStyle(blur).opacity);
        sampler.drawImage(blur, p.left, p.top, p.width, p.height);
        sampler.globalAlpha = 1;
      }
      const img = panel.querySelector('img');
      const f = img.parentNode.getBoundingClientRect();
      const cover = Math.max(f.width / img.naturalWidth, f.height / img.naturalHeight);
      const width = img.naturalWidth * cover;
      const height = img.naturalHeight * cover;
      const [x, y] = getComputedStyle(img).transformOrigin.split(' ').map(parseFloat);
      const zoom = C.ImageZoom ? 1.15 : 1; // halfway through the zoom
      sampler.save();
      sampler.beginPath();
      sampler.rect(f.left, f.top, f.width, f.height);
      sampler.clip();
      sampler.translate(f.left + x, f.top + y);
      sampler.scale(zoom, zoom);
      sampler.drawImage(img, (f.width - width) / 2 - x, (f.height - height) / 2 - y, width, height);
      sampler.restore();
    }
  }

  // True when the secondary colour suits this area better than the primary one. The darker of the
  // two must win clearly on average and be readable nearly everywhere: light text has a strong shadow
  // that carries it over bright patches, while dark text disappears in dark ones.
  function needsSwap({ left, top, right, bottom }) {
    const x = Math.max(0, Math.floor(left * SAMPLE));
    const y = Math.max(0, Math.floor(top * SAMPLE));
    const width = Math.min(sampler.canvas.width, Math.ceil(right * SAMPLE)) - x;
    const height = Math.min(sampler.canvas.height, Math.ceil(bottom * SAMPLE)) - y;
    if (width <= 0 || height <= 0) return false;
    const { data } = sampler.getImageData(x, y, width, height);
    const dark = Math.min(primary, secondary);
    const light = Math.max(primary, secondary);
    let gain = 0;
    let unreadable = 0;
    for (let i = 0; i < data.length; i += 4) {
      const background = luminance(data[i], data[i + 1], data[i + 2]);
      const darkContrast = contrast(dark, background);
      gain += darkContrast - contrast(light, background);
      if (darkContrast < MIN_DARK_CONTRAST) unreadable++;
    }
    const pixels = data.length / 4;
    const useDark = gain > DARK_MARGIN * pixels && unreadable <= MAX_UNREADABLE * pixels;
    return useDark === secondary < primary;
  }

  function setSwap(el, swap) {
    el.classList.toggle('swapped', swap);
    el.classList.toggle('dark-text', swap === secondary < primary);
  }

  // Colours the captions of a slide already in the page, and returns a function that colours
  // the text outside the slide, to be called when the new photo starts to appear.
  function applyContrast(slide) {
    drawSample(slide);
    for (const caption of slide.querySelectorAll('.caption')) {
      setSwap(caption, needsSwap(caption.getBoundingClientRect()));
    }
    // The pause sign and the status are usually hidden, so their corners are measured instead.
    const w = window.innerWidth;
    const bottom = window.innerHeight * 0.1;
    const swaps = [
      ['info', $('info').getBoundingClientRect()],
      ['paused', { left: w * 0.9, top: 0, right: w, bottom }],
      ['status', { left: 0, top: 0, right: w * 0.35, bottom }],
    ].map(([id, area]) => [id, needsSwap(area)]);
    return () => swaps.forEach(([id, swap]) => setSwap($(id), swap));
  }

  // ---------- slideshow ----------
  const stage = $('stage');
  const history = [];
  let position = -1;
  let current = null;
  let upcoming = null;
  let paused = false;
  let busy = false;
  let timer = 0;

  // Skips photos the server cannot deliver (e.g. no preview generated yet). Connection
  // failures are passed on instead, so an outage does not eat through the queue.
  async function nextWorkingSlide() {
    for (let attempt = 1; ; attempt++) {
      const photos = await nextSlide();
      try {
        return await buildSlide(photos);
      } catch (e) {
        if (attempt === 10 || e.name === 'TypeError' || e.name === 'AbortError') throw e;
        console.warn('skipped', photos.map(p => p.id).join(), e.message);
      }
    }
  }

  function prepareNext() {
    if (!upcoming) {
      upcoming = nextWorkingSlide();
      upcoming.catch(() => {}); // reported when it is awaited in go()
    }
    return upcoming;
  }

  // The old photo fades out to black first, then the new one fades in.
  function show(slide) {
    const old = current;
    current = slide.el;
    stage.appendChild(current);
    current.getBoundingClientRect(); // commit opacity 0 so the fade runs
    if (C.AutoContrast) setTimeout(applyContrast(current), old ? fade / 2 : 0);
    if (old) {
      current.style.transitionDelay = fade / 2 + 25 + 'ms';
      old.style.transitionDelay = '0ms';
      old.classList.remove('visible');
      setTimeout(() => { old.remove(); release(old); }, fade + 100);
    }
    current.classList.add('visible');
  }

  function schedule(delay) {
    clearTimeout(timer);
    if (!paused) timer = setTimeout(() => go(1), delay);
  }

  async function go(direction) {
    if (busy || (direction < 0 && position <= 0)) return;
    busy = true;
    clearTimeout(timer);
    let delay = interval;
    try {
      const target = position + direction;
      if (target < history.length) {
        show(await buildSlide(history[target]));
        position = target;
      } else {
        const pending = prepareNext();
        let slide;
        try { slide = await pending; } finally { upcoming = null; }
        show(slide);
        history.push(slide.photos);
        if (history.length > HISTORY) history.shift();
        position = history.length - 1;
      }
      $('status').textContent = '';
      prepareNext();
    } catch (e) {
      console.error('slide', e);
      $('status').textContent = 'Cannot load photos (' + e.message + '). Retrying… Press Up for settings.';
      delay = 10000;
    } finally {
      busy = false;
      schedule(delay);
    }
  }

  function togglePause() {
    paused = !paused;
    $('paused').hidden = !paused;
    document.body.classList.toggle('is-paused', paused);
    schedule(interval);
  }

  // ---------- clock and weather ----------
  function tick() {
    const now = new Date();
    $('clock').textContent = formatDate(now, C.ClockFormat || 'HH:mm');
    $('date').textContent = formatDate(now, C.ClockDateFormat || 'eee, MMM d');
  }

  async function updateWeather() {
    try {
      const [lat, lon] = C.WeatherLatLong.split(',').map(s => s.trim());
      const units = C.UnitSystem || 'metric';
      const w = await request('https://api.openweathermap.org/data/2.5/weather?' + new URLSearchParams(
        { lat, lon, units, lang, appid: C.WeatherApiKey }));
      $('weather-temp').textContent = (w.name ? w.name + ', ' : '') + w.main.temp.toFixed(1) + '°';
      $('weather-desc').textContent = C.ShowWeatherDescription ? w.weather[0].description : '';
      const icon = C.WeatherIconUrl;
      $('weather-icon').hidden = !icon;
      if (icon) $('weather-icon').src = icon.replace('{IconId}', encodeURIComponent(w.weather[0].icon));
      $('weather').hidden = false;
    } catch (e) {
      console.error('weather', e); // keep the last reading
    }
  }

  // ---------- TV integration ----------
  const KEY = { LEFT: 37, RIGHT: 39, OK: 13, BACK: 10009, PLAY: 415, PAUSE: 19, PLAY_PAUSE: 10252 };

  document.addEventListener('keydown', e => {
    switch (e.keyCode) {
      case KEY.LEFT: go(-1); break;
      case KEY.RIGHT: go(1); break;
      case KEY.OK: case KEY.PLAY_PAUSE: togglePause(); break;
      case KEY.PLAY: if (paused) togglePause(); break;
      case KEY.PAUSE: if (!paused) togglePause(); break;
      case KEY.BACK: if (window.tizen) window.tizen.application.getCurrentApplication().exit(); break;
    }
  });

  if (window.tizen) {
    for (const k of ['MediaPlayPause', 'MediaPlay', 'MediaPause']) {
      try { window.tizen.tvinputdevice.registerKey(k); } catch (e) { console.error('key', k, e); }
    }
  }

  function keepScreenOn() {
    try {
      const app = window.webapis.appcommon;
      app.setScreenSaver(app.AppCommonScreenSaverState.SCREEN_SAVER_OFF);
    } catch (e) {
      console.error('screensaver', e); // expected outside a TV
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) keepScreenOn(); });

  // ---------- start ----------
  root.style.fontSize = C.BaseFontSize || '17px';
  root.style.setProperty('--primary', C.PrimaryColor || '#f5deb3');
  root.style.setProperty('--secondary', C.SecondaryColor || '#000000');
  // Light text always gets the darker colour as its shadow; dark text has its own in style.css.
  if (C.AutoContrast && primary < secondary) root.style.setProperty('--secondary', C.PrimaryColor || '#f5deb3');
  root.style.setProperty('--swapped-primary', C.SecondaryColor || '#000000');
  root.style.setProperty('--fade', fade / 2 + 'ms');
  root.style.setProperty('--zoom-time', interval + 2 * fade + 'ms');
  document.body.classList.toggle('zoom', Boolean(C.ImageZoom));
  document.body.classList.toggle('fill', Boolean(C.ImageFill));

  keepScreenOn();
  if (C.ShowClock) {
    tick();
    setInterval(tick, 1000);
  }
  if (C.WeatherApiKey && C.WeatherLatLong) {
    updateWeather();
    setInterval(updateWeather, 10 * 60 * 1000);
  }
  if (C.ImmichServerUrl && C.ApiKey) go(1);
  else $('status').textContent = 'Press Up to enter your Immich address and API key.';
})();
