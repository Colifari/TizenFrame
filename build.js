// Turns Settings.yml + app/ into dist/app (unpacked) and dist/TizenFrame.wgt.
// With --release it makes dist/release and dist/TizenFrame-release.wgt instead, from the sample
// settings without any server or keys: the user enters those on the TV.
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const JSZip = require('jszip');

const root = __dirname;
const release = process.argv.includes('--release');
if (release && process.argv.length > 3) throw new Error('--release does not take a settings file');
const settingsFile = release ? path.join(root, 'Settings_sample.yml')
  : path.resolve(process.argv[2] || path.join(root, 'Settings.yml'));
const settings = yaml.load(fs.readFileSync(settingsFile, 'utf8'));
const g = settings.General || {};
const accounts = settings.Accounts || [];
const a = accounts[0];
if (release) {
  g.WeatherApiKey = g.WeatherLatLong = a.ImmichServerUrl = a.ApiKey = null;
} else if (!a || !a.ImmichServerUrl || !a.ApiKey) {
  throw new Error('Accounts[0] needs ImmichServerUrl and ApiKey');
}

// Say so when a setting is switched on that this app does not implement.
const isSet = v => Array.isArray(v) ? v.length > 0 : Boolean(v);
for (const k of ['Webcalendars', 'DownloadImages', 'Style', 'Webhook', 'ShowProgressBar', 'ImagePan', 'PlayAudio']) {
  if (isSet(g[k]) && g[k] !== 'none') console.warn(`warning: General.${k} is not supported and is ignored`);
}
for (const k of ['ShowMemories', 'ShowFavorites', 'ShowVideos', 'ApiKeyFile']) {
  if (isSet(a[k])) console.warn(`warning: Accounts.${k} is not supported and is ignored`);
}
if (accounts.length > 1) console.warn('warning: only the first account is used');

// Only what the app reads is packaged, so other secrets stay out of the .wgt.
const pick = (from, keys) => Object.fromEntries(keys.map(k => [k, from[k] === undefined ? null : from[k]]));
const config = {
  ...pick(g, ['WeatherApiKey', 'WeatherLatLong', 'UnitSystem', 'Language', 'Interval', 'TransitionDuration',
    'ShowClock', 'ClockFormat', 'ClockDateFormat', 'ShowPhotoDate', 'PhotoDateFormat', 'ShowImageDesc',
    'ShowPeopleDesc', 'ShowAlbumName', 'ShowImageLocation', 'ImageLocationFormat', 'PrimaryColor',
    'SecondaryColor', 'AutoContrast', 'BaseFontSize', 'ShowWeatherDescription', 'WeatherIconUrl',
    'ImageZoom', 'ImageFill', 'Layout']),
  ...pick(a, ['ImmichServerUrl', 'ApiKey', 'ShowOnThisDayMemories', 'ShowBirthdayMemories', 'ShowArchived',
    'ImagesFromDate', 'ImagesUntilDate', 'ImagesFromDays', 'Rating']),
};
for (const k of ['Albums', 'ExcludedAlbums', 'People', 'ExcludedPeople', 'Tags', 'ExcludedTags']) {
  config[k] = [].concat(a[k] === undefined || a[k] === null ? [] : a[k]).filter(v => v !== null).map(String);
}
if (!release) config.ImmichServerUrl = config.ImmichServerUrl.replace(/\/+$/, '');

(async () => {
  const out = path.join(root, 'dist', release ? 'release' : 'app');
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(root, 'app'), out, { recursive: true });
  fs.writeFileSync(path.join(out, 'config.js'), `window.CONFIG = ${JSON.stringify(config, null, 2)};\n`);

  const zip = new JSZip();
  for (const f of fs.readdirSync(out)) zip.file(f, fs.readFileSync(path.join(out, f)));
  const wgt = path.join(root, 'dist', release ? 'TizenFrame-release.wgt' : 'TizenFrame.wgt');
  fs.writeFileSync(wgt, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log(`built ${wgt}`);
})();
