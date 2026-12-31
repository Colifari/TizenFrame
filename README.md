# TizenFrame

A photo frame app for Samsung TVs that shows photos from your [Immich](https://immich.app) server.
It is inspired by [ImmichFrame](https://github.com/immichFrame/ImmichFrame) and reads the same style of
settings file, but runs entirely on the TV: there is no extra server to host.

![TizenFrame showing a landscape photo with the clock, weather, photo date and location](docs/screenshot.jpg)

New here? See [Getting started](#getting-started).

## Features

- Random photos from the whole library, mixed with "on this day" memories and birthday photos
- Choose or exclude albums, people and tags
- Two portrait photos side by side (split view)
- Slow zoom in or out inside a fixed frame, centred on the first named face
- Fade out / fade in between photos
- Clock, date and current weather
- Captions with icons: date, description, albums, people and location
- Settings screen on the TV, used with the remote
- Text colour that adapts to the photo behind it (optional)
- Skips photos the server cannot deliver, and retries by itself when the connection drops
- Turns off the TV screensaver while it runs

## Requirements

- Samsung TV with Tizen 8.0 or newer (used on Tizen 10)
- Immich server the TV can reach. Developed against Immich 3.4; older versions may differ. If you use
  HTTPS, the certificate must be valid.
- Immich API key
- [OpenWeatherMap](https://openweathermap.org/api) API key (optional, for weather)
- On the PC: [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) to sign and install the app, and
  [Node.js](https://nodejs.org) 18 or newer if you build it yourself

### Immich API key permissions

The app only reads data. A key limited to these permissions should be enough (not tested with a limited key):

`asset.read`, `asset.view`, `asset.statistics`, `album.read`, `person.read`, `face.read`, `memory.read`

The `Tags` setting also needs `tag.read`.

## Getting started

You do not need to build anything or edit a settings file.

1. **Create an Immich API key.** In the Immich web app, open **Account Settings > API Keys** and create a key with
   [these permissions](#immich-api-key-permissions). Copy it: Immich shows it only once.
2. **Download the app.** Get `TizenFrame-release.wgt` from the
   [Releases page](https://github.com/Colifari/TizenFrame/releases).
3. **Install it** with Apps2Samsung, as described in [Install on the TV](#install-on-the-tv).
4. **Start TizenFrame on the TV.** The first time, it opens the settings screen at **Immich server**:
   - **Address**: press OK, type the address of your server, for example `http://192.168.1.10:2283` (without
     `/api`), then press Done on the keyboard.
   - **API key**: do the same with the key from step 1.
5. **Press Back.** The slideshow starts.

To change anything later, press **Up** during the slideshow. For weather, enter your OpenWeatherMap key and your
latitude and longitude under **Weather**. See [Settings](#settings) for what everything does.

## Build

Only needed to build your own settings into the app, or to change it.

1. Create `Settings.yml` in the project folder (see [Settings](#settings)).
2. Run:

   ```
   npm install
   npm run build
   ```

The result is `dist/TizenFrame.wgt`. To build from another settings file:

```
npm run build -- path/to/Other.yml
```

### Release build

```
npm run build:release
```

This makes `dist/TizenFrame-release.wgt` from `Settings_sample.yml`, without a server address or keys. It never
reads `Settings.yml`, so it is the **only** package that is safe to publish.

> **Keep `Settings*.yml` and everything else in `dist/` private.** They contain your API keys. Both are listed in
> `.gitignore`.

## Install on the TV

1. Turn on Developer Mode: open **Apps** on the TV, enter `12345` with the remote, switch Developer Mode on,
   enter the IP address of your PC, then restart the TV.
2. Open Apps2Samsung, select the TV, choose the `.wgt` file and press **Install**.

The package is built unsigned; Apps2Samsung signs it with your Samsung certificate.

To update, download or build the new version and install it over the existing app. When you release a change,
raise `version` in `app/config.xml`.

## Remote control

| Button | Action |
| --- | --- |
| Left / Right | Previous / next photo |
| OK or Play/Pause | Pause or resume |
| Up / Down | Open the [settings screen](#changing-settings-on-the-tv) |
| Back | Exit |

## Settings

`Settings.yml` is built into the app and gives the starting values, so **rebuild and reinstall after changing
it**. Every setting listed below can also be changed on the TV.

### Changing settings on the TV

Press Up or Down during the slideshow. Tizen has no documented way for an app to add its settings to the TV's
own Settings menu, so the screen is part of the app.

| Button | Action |
| --- | --- |
| Up / Down | Move |
| OK | Switch, type a value, or open a list of albums, people or tags |
| Left / Right | Previous / next common value |
| Back | Return or close; the slideshow restarts if something changed |

- Changes are saved on the TV and win over `Settings.yml`, also after an update. They are marked with ●.
- **Undo all changes made on this TV**, at the bottom, goes back to `Settings.yml`.
- Anyone with the remote can change the settings, including the exclusions. Stored API keys are not displayed.

### Example

Minimal example:

```yaml
General:
  WeatherApiKey: 'your-openweathermap-key'
  WeatherLatLong: '40.7128, -74.0060'
  Interval: 45
  TransitionDuration: 2
  ShowClock: true
  ShowPhotoDate: true
  ShowImageDesc: true
  ShowPeopleDesc: true
  ShowAlbumName: true
  ShowImageLocation: true
  ShowWeatherDescription: true
  WeatherIconUrl: 'https://openweathermap.org/img/wn/{IconId}.png'
  ImageZoom: true
  Layout: splitview
Accounts:
  - ImmichServerUrl: 'https://immich.example.com'
    ApiKey: 'your-immich-api-key'
    ShowOnThisDayMemories: true
    ShowBirthdayMemories: true
```

On/off settings that are left out are off.

### General

| Setting | Meaning | If left out |
| --- | --- | --- |
| `Interval` | Seconds each photo is shown | `45` |
| `TransitionDuration` | Seconds for the whole fade; half out, half in | `2` |
| `Layout` | `splitview` pairs portrait photos; anything else shows one at a time | one at a time |
| `ImageZoom` | Zoom photos by 30% while shown | off |
| `ImageFill` | Fill the screen by cropping, instead of blurred borders | off |
| `ShowClock` | Show the time and date | off |
| `ClockFormat` | Time format | `HH:mm` |
| `ClockDateFormat` | Date format above the clock | `eee, MMM d` |
| `ShowPhotoDate` | Show the date the photo was taken | off |
| `PhotoDateFormat` | Photo date format | `dd.MM.yyyy` |
| `ShowImageDesc` | Show the photo description | off |
| `ShowAlbumName` | Show the albums containing the photo | off |
| `ShowPeopleDesc` | Show the names of people in the photo | off |
| `ShowImageLocation` | Show where the photo was taken | off |
| `ImageLocationFormat` | Which of `City`, `State`, `Country` to show, and their order | `City,State,Country` |
| `WeatherApiKey` | OpenWeatherMap key | no weather |
| `WeatherLatLong` | `'latitude, longitude'` for the weather | no weather |
| `UnitSystem` | `metric` or `imperial` | `metric` |
| `ShowWeatherDescription` | Show text such as "overcast clouds" | off |
| `WeatherIconUrl` | Icon address; `{IconId}` is replaced | no icon |
| `Language` | Language for day and month names and the weather text | `en` |
| `PrimaryColor` | Colour of text, icons and the line between side-by-side photos | `#f5deb3` |
| `SecondaryColor` | Colour of the shadow behind text and icons | `#000000` |
| `AutoContrast` | For each photo, every text block uses the lighter of the two colours, or the darker one where the background is bright throughout. Dark text gets a thin grey shadow, light text a shadow in the darker colour | off |
| `BaseFontSize` | Scales all text and icons | `17px` |

Date formats can use `yyyy yy MMMM MMM MM M dd d eeee eee HH H hh h mm ss a`.

### Accounts

Only the first account is used.

| Setting | Meaning |
| --- | --- |
| `ImmichServerUrl` | Server address, without `/api` (required) |
| `ApiKey` | Immich API key (required; `ApiKeyFile` is not supported) |
| `ShowOnThisDayMemories` | Mix in photos taken on this day in earlier years |
| `ShowBirthdayMemories` | Mix in photos of people whose birthday is today; needs birth dates set in Immich |
| `ShowArchived` | Include archived photos |
| `ImagesFromDate`, `ImagesUntilDate` | Only random photos in this date range, for example `'2020-01-02'` |
| `ImagesFromDays` | Only random photos from the last N days; replaces `ImagesFromDate` |
| `Rating` | Only random photos with this rating |

### Choosing photos

| Setting | Meaning |
| --- | --- |
| `Albums`, `People`, `Tags` | Show photos from any of these. If all three are empty, the whole library is used. |
| `ExcludedAlbums`, `ExcludedPeople`, `ExcludedTags` | Never show these photos, including in memories and birthdays |

```yaml
Accounts:
  - ImmichServerUrl: 'https://immich.example.com'
    ApiKey: 'your-immich-api-key'
    Albums:
      - Summer 2024
      - Family
    ExcludedPeople:
      - John Smith
    Tags:
      - Travel/Europe
```

- Use names exactly as they appear in Immich (upper and lower case matter), or IDs.
- Tags use the full path. A tag also covers the tags below it: `Travel` includes `Travel/Europe`.
- An album or person that is not found stops the slideshow with a message, so a typing mistake in an
  exclusion cannot go unnoticed. `ExcludedTags` is not checked this way.
- Memories and birthdays are added on top of `Albums`, `People` and `Tags`. To see only your selection, set
  `ShowOnThisDayMemories` and `ShowBirthdayMemories` to `false`.

### Not supported

The build prints a warning if you turn one of these on:

- General: `Webcalendars`, `DownloadImages`, `Style`, `Webhook`, `ShowProgressBar`, `ImagePan`, `PlayAudio`
- Accounts: `ShowMemories`, `ShowFavorites`, `ShowVideos`, `ApiKeyFile`

Any other ImmichFrame setting, such as `AuthenticationSecret` or `RenewImagesDuration`, is ignored without a warning.

## Troubleshooting

Errors appear in the top left corner of the screen.

| Problem | What to check |
| --- | --- |
| `Cannot load photos (Failed to fetch)` | The TV cannot reach the server: check the address, port, certificate and network. If those are fine, the TV may be blocking the request; allow cross-origin requests (CORS) in your reverse proxy, including the `x-api-key` header. |
| `Cannot load photos (HTTP 401)` or `403` | The API key is wrong or lacks a permission |
| `Cannot load photos (no photos match the settings)` | Loosen the date or rating filters |
| `album not found`, `person not found` or `tag not found` | Clear the entry marked "not found" on the settings screen, or correct `Settings.yml` and rebuild |
| `Tags needs an API key with the tag.read permission` | Add that permission to the key in Immich |
| Weather is missing | Check `WeatherApiKey` and `WeatherLatLong` |
| Old app icon after an update | Uninstall the app, then install it again |

## Project structure

| Path | Purpose |
| --- | --- |
| `app/app.js` | Slideshow, captions, clock, weather and remote control |
| `app/settings.js` | Settings screen and the values saved on the TV |
| `app/style.css`, `app/index.html` | Layout |
| `app/config.xml` | Tizen app manifest: ID, version and privileges |
| `app/icon.png` | App icon |
| `build.js` | Converts the settings and creates the `.wgt` |
| `docs/screenshot.jpg` | Screenshot used in this README |
| `Settings.yml` | Your settings (not in git) |
| `dist/` | Build output (not in git) |

### Preview on a PC

After building, you can open the app in Edge with web security turned off, in a separate profile. Use this
window only for the preview:

```
msedge --disable-web-security --allow-file-access-from-files --user-data-dir=%TEMP%\tizenframe "file:///C:/Git/TizenFrame/dist/app/index.html"
```

Run it from the Windows Run dialog (Win+R). The arrow keys and Enter work like the remote.

## Credits

- [ImmichFrame](https://github.com/immichFrame/ImmichFrame) for the original idea and design
- [Immich](https://github.com/immich-app/immich) for the server and the logo used as the app icon
- [Material Design Icons](https://pictogrammers.com/library/mdi/) for the caption icons
- [OpenWeatherMap](https://openweathermap.org) for weather data

This is a personal project, not affiliated with Immich, ImmichFrame or Samsung.
