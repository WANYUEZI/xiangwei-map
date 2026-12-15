# Xiangwei Map · Local Tourism WeChat Mini Program

[简体中文](README.md) | **English**

A local tourism guide and booking mini program built on the **native WeChat Mini Program framework + CloudBase (WeChat Cloud Development)**, shipped with two optional admin consoles (a plain Node server, and a Vue 3 + Vite app).

Travelers use the mini program to browse attractions, follow curated routes, book activities, and leave reviews. Operators use the admin side to maintain content, approve bookings, and read the numbers.

## Features

### Traveler side

| Module                       | What it does                                                         |
| ---------------------------- | -------------------------------------------------------------------- |
| Home `pages/home`            | Carousel, featured content, quick entries                            |
| Map `pages/map`              | Local points of interest rendered with the native `map` component    |
| Routes `pages/routes`        | Curated tour routes, list and detail                                 |
| Category `pages/category`    | Browse food / products / facilities / murals by type                 |
| Detail `pages/detail`        | Content detail, favorites, reviews                                   |
| Activity `pages/activity`    | Activity list and sign-up entry                                      |
| Booking `pages/booking-form` | Submit a booking                                                     |
| Profile `pages/profile`      | Sign in, plus my bookings / favorites / reviews / surveys / feedback |

### Admin side (inside the mini program)

`admin-panel`, `admin-bookings`, `admin-reviews`, `admin-feedback`, `admin-content`, `admin-accounts`, `live-manage`, `live-form` and the `survey-*` pages cover booking approval, review and feedback handling, content CRUD, admin account management, live-stream configuration, and survey editing and statistics.

### Web admin consoles (optional)

- `web-admin/` — a plain Node `http` server serving a single-page HTML console, proxying requests to the `adminWeb` cloud function.
- `vue-admin/` — the same console rebuilt with Vue 3 + Vite, proxying WeChat API calls through Vite middleware.

## Project layout

```
xiangwei-map/
├── app.js / app.json / app.wxss      Mini program entry and global config
├── pages/                            Pages (each with .js/.json/.wxml/.wxss)
├── utils/                            Shared modules
│   ├── cloud-db.js                   Cloud database access wrapper
│   ├── app-config.js                 AppID and cloud env ID (single source)
│   └── admin-config.js               Default admin account and password
├── cloudfunctions/                   Cloud functions
│   ├── getOpenid/                    Resolve the caller's openid
│   ├── addBooking/                   Create a booking
│   ├── addReview/                    Create a review
│   ├── submitFeedback/               Submit user feedback
│   ├── adminManage/                  Privileged admin operations (password checked server-side)
│   ├── adminWeb/                     HTTP-triggered function behind the web consoles
│   ├── initContentData/              Seed demo content
│   └── migrateActivitiesToMurals/    One-off data migration
├── assets/                           Icons and images
├── tools/                            Local debugging and validation scripts
├── web-admin/                        Node admin console
├── vue-admin/                        Vue 3 + Vite admin console
├── 云开发集成方案.md                   CloudBase setup and deployment notes (Chinese)
└── .prettierrc.json                  Formatter config
```

## Getting started

### 1. Import the project

Open WeChat DevTools, choose **Import project**, and point it at the repository root. Replace `appid` in `project.config.json` with your own mini program AppID.

### 2. Enable CloudBase

In DevTools, open **Cloud Development** → activate it → note the environment ID. It is defined once in `utils/app-config.js` (consumed by `app.js`) — update it there.

### 3. Deploy the cloud functions

In the file tree, right-click each folder under `cloudfunctions/` → **Upload and deploy: install dependencies in the cloud**.

| Cloud function              | Purpose                                                      |
| --------------------------- | ------------------------------------------------------------ |
| `getOpenid`                 | Resolve the caller's openid for binding bookings and reviews |
| `addBooking`                | Write a booking                                              |
| `addReview`                 | Write a review                                               |
| `submitFeedback`            | Write user feedback                                          |
| `adminManage`               | Privileged admin operations; the password is verified here   |
| `adminWeb`                  | HTTP-triggered function used by the web consoles             |
| `initContentData`           | Seed demo content                                            |
| `migrateActivitiesToMurals` | One-off data migration                                       |

### 4. Create the database collections

In the CloudBase console → Database, create the collections you need:

```
content_shops       content_products    content_facilities
content_murals      content_routes      content_banners
content_activities  bookings            reviews
feedback            surveys             survey_responses
survey_modal_dismissed
```

### 5. Run

Compile and preview. Sign in to the admin features with the default admin account (see below).

## Configuration and environment variables

Secrets are injected through environment variables instead of being committed; when a variable is absent, the code falls back to a documented default.

| Variable         | Purpose                                                  | Used by                                                                     |
| ---------------- | -------------------------------------------------------- | --------------------------------------------------------------------------- |
| `WX_APPID`       | Mini program AppID                                       | `web-admin/server.js`, `vue-admin/wx-proxy.js`, `tools/cloud-api-helper.js` |
| `WX_APP_SECRET`  | Mini program AppSecret (**never commit this**)           | `web-admin/server.js`, `vue-admin/wx-proxy.js`, `tools/cloud-api-helper.js` |
| `WX_ENV_ID`      | CloudBase environment ID                                 | `web-admin/server.js`, `vue-admin/wx-proxy.js`, `tools/cloud-api-helper.js` |
| `ADMIN_PASSWORD` | Admin password; overrides the default in cloud functions | `cloudfunctions/*`, `web-admin/server.js`                                   |
| `PORT`           | `web-admin` port, default 8080                           | `web-admin/server.js`                                                       |
| `VITE_ADMIN_PW`  | Admin password injected at build time                    | `vue-admin/src/api/cloudbase.js`                                            |

- `web-admin/config.json` and `vue-admin/.env.local` are gitignored. Create them from the templates on first run:
  - `web-admin/config.example.json` → `web-admin/config.json`
  - `vue-admin/.env.example` → `vue-admin/.env.local`
- The mini program client (`pages/`) cannot read environment variables, so the default admin account lives in `utils/admin-config.js`. Change it before going live, and rely on the server-side check in the cloud functions as the real gate.

### Running the web consoles

```bash
# Node version
cd web-admin
node server.js          # or double-click start-web-admin.bat in the repo root

# Vue version
cd vue-admin
npm install
npm run dev
```

## Code style

Everything is formatted with Prettier (2-space indent, single quotes, 120-column width, no trailing commas):

```bash
npm install       # install prettier
npm run format    # format js / json / wxss / vue / md
npm run format:check
```

WXML files are excluded from automatic formatting because of their template syntax, and are kept aligned by hand.

## Configuration baseline

The whole project runs on one identity; check each row when changing it:

| Value        | Canonical value            | Defined in                                                                    |
| ------------ | -------------------------- | ----------------------------------------------------------------------------- |
| AppID        | `wx30f8f01092217324`       | `project.config.json`, `utils/app-config.js`, `vue-admin/wx-proxy.js`         |
| Cloud env ID | `cloud1-d3gykjonf1d880e6e` | `utils/app-config.js` (single source for the client), `vue-admin/wx-proxy.js` |

- On the client, AppID and environment ID live in `utils/app-config.js`; `app.js` imports the constant instead of hardcoding it.
- `project.config.json` cannot reference a JS constant, so its `appid` has to be kept in sync by hand.
- `cloudfunctions/adminWeb` uses `tcb.SYMBOL_CURRENT_ENV`, so it always targets the environment it is deployed into.
- Both web consoles accept `WX_APPID` and `WX_ENV_ID` overrides and fall back to the values above.

## Known issues

- `tools/validate-miniapp.js` is an early self-check script. Some of its assertions (for example "the routes page must record used routes") no longer match the current business logic, so it fails when run. Update or ignore it as needed.

## License

[MIT](LICENSE)
