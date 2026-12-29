<p align="center">
  <img src="icon-192.png" width="88" alt="Compound app icon">
</p>

<h1 align="center">Compound</h1>

<p align="center">A daily ledger of promises made and kept. Small days, compounded.</p>

<p align="center">
  <a href="https://justasudonoob.github.io/Compound/"><b>Open the app →</b></a>
  &nbsp;·&nbsp; works offline &nbsp;·&nbsp; iPhone, iPad, Android, Windows, Mac &nbsp;·&nbsp; free, no account
</p>

<p align="center">
  <img src="docs/screenshots/today.jpg" width="200" alt="Today: tasks, chores, coach notes">
  <img src="docs/screenshots/calendar.jpg" width="200" alt="Calendar: days coloured by completion">
  <img src="docs/screenshots/learn.jpg" width="200" alt="Learn: daily practice for each skill">
  <img src="docs/screenshots/goals.jpg" width="200" alt="Goals: departures board with countdowns">
</p>

<p align="center">Why it is called Compound: <a href="https://justasudonoob.github.io/projects/#compound">365 dominoes, and what 1% a day adds up to</a></p>

## What it does

| Tab | What you do there |
|---|---|
| **Today** | Write the day's tasks, tick them off for XP, close out the day. Give a task a start time and length to see your schedule, with a warning when the day is overbooked or blocks overlap. Rate mood and energy, run a focus timer on a task, add photos, apply a saved day template. |
| **Plan** | Everything on one page, by day, week, month and year: study, daily habits, weekly and monthly items, things with a date, goals and what opens later. Tick from here, and look back at any past week or month. Overdue items stay on top until they are done. Paste a whole plan written by Claude, or add items yourself. |
| **Story** | Each day becomes an episode. Plan it on the morning screen, tell what happened by voice or typing, and a chapter is written when you close the day. |
| **Habits** | Daily habits as big tiles you tap, a month board like a habit spreadsheet (tap any square to fix a past day), and a card per habit with streak, best run, 30-day rate and a 28-day strip. Each tick is +5 xp, a perfect day +25, a week at 80% or better +100, and every 7 ticks levels a habit up. Streaks of 7, 21, 30, 66, 100 and 365 days get a celebration, and a streak of 3+ glows red after 6 PM if today is not ticked. Today shows a one-tap strip of the same habits. |
| **Prep** | A day-by-day study quest loaded from a plan file (a CFA Level I, May 2027 fast track is built in under `plans/`). Each day shows the CFA and ML targets, the checkpoint (topic test, mock, milestone) and a bad-day floor. You log hours, questions, readings and ML time; XP comes from the work, Full or Floor keeps a streak (×1.1 at 7 days, ×1.2 at 21, ×1.3 at 50), every 14 kept days earns a shield that saves one missed day, and every Sunday a weekly boss checks five things. Ranks run from Candidate to Partner, and a chart races your XP against par (80% of the XP on offer). Today gets the day's CFA and ML items, reminders nudge at the plan time and at 23:30 if the floor is not kept, the next 14 days of study blocks can go to your calendar as an .ics file, and each day's log can go to a Google Sheet (below). Prep XP adds to your level. |
| **Calendar** | Month view with recurring chores, where each day turns green (85%+), yellow (50 to 85%) or red (under 50%); ✎ marks logged days and ◉ days with photos. **Year** view of the last 12 months, a **Week** review (what slipped, stats, three priorities for next week), and a **Recap** of each month with its photos. Each chore shows its streak, best streak and a 20-week heatmap. |
| **Learn** | Level-by-level plans for Japanese, ML / Python, quant finance and fitness, or any skill you plan with AI. One practice a day per skill, plus spaced reviews. A CFA Level I pack: the 10 topics with 2027 exam weights, a reading plan back from your exam date, question logging with accuracy per topic, and formulas in spaced review. |
| **Goals** | Long and short-term goals on a departures board, with steps and an on-time or delayed status. |
| **Board** | Sticky-note promises to people. Peel one off when it's kept. |
| **Growth** | Your compound balance: a kept day adds 1%, an empty day takes 1% away. |
| **Log, History** | A permanent record of every day. **Search** (header, or press /) finds anything: tasks, log entries, day notes, photo captions, notes, goals and weekly reviews. |

**Looks** (footer → look): three flagship looks, each with a live animated scene, its own scoreboard and its own effects: **Floodlights** (a football night: stadium, floodlights, camera flashes, a KEPT–PLAN scoreboard with match clock and last-5 form, a GOAL replay), **Power Up** (a shonen battle: an aura that grows as you finish tasks, impact frames on every tick, a special move on a perfect day) and **Neon Rain** (a rainy cyberpunk city behind holographic panels, glitch effects, JOB COMPLETE). On phones these move the tabs to a bar at the bottom. Then 17 more looks in genres you can filter by. Futuristic: Neon Grid, Aurora, Holo, Mission Control. Finance: NIFTY Tape (green phosphor market screen), Portfolio (ink black, ice blue and amber, with drifting yield curves), Terminal, Ledger. Tech: Blueprint. Anime: Skyward, Manga, Sakura. Sports: Matchday, Track Day. Calm: Zen Garden, Tide. Retro: Arcade. There is also a **weekly drop**: a new look every Monday, generated from one of the futuristic styles in new colours. Pick the drop to get each new one automatically, or save one to keep it after its week. Choose **Same look on every page**, or **Different look per page** to give Today, Calendar, Goals and the rest a look each. Each look has its own colours, type and celebration. Ticking a task bursts particles and fills the day's ring; quick ticks build a combo for bonus XP; a perfect day, a streak milestone or a new level gets a full-screen moment; 23 achievements sit on the Growth tab. Celebrations can be set to full, subtle or off, and follow the system's reduced-motion setting.

A voice coach (female or male) speaks at key moments and works offline.

**Reminders:** while Compound is open it can notify you 5 minutes before a time block, when a focus block ends, and in the evening if the day is still open. For alerts when it is closed, the Reminders screen adds a daily morning and evening nudge, or today's time blocks, to your phone's own calendar.

## The coach learns from you

All of this runs on your device, with no internet needed:

- It tries different practice types for each skill and learns which ones you actually finish. Tap **Wrong for me** and it drops that practice for a week.
- After about 20 past tasks, it flags tasks you are likely to miss, with the reason.
- After about 10 logged days, it points out patterns such as your weakest weekday. Every note has 👍 and 👎, and 👎 hides that note for three weeks.

## AI planning and chat (optional, free options)

| Way | Cost | Setup |
|---|---|---|
| Copy and paste | Free | None. Tap **Copy**, paste into Claude, ChatGPT or Gemini, then paste the answer back. |
| Gemini key | Free tier, daily limits | Get a key at [aistudio.google.com](https://aistudio.google.com) (Get API key), then paste it in Learn → AI settings. |
| Claude key | Paid per use | Key from [console.anthropic.com](https://console.anthropic.com), pasted in AI settings. |

Keys stay on your device and are never included in exports or backups. On Google's free tier, what you send may be used to improve Google's products, so keep private details out.

## Claude ticks and adds by itself (optional, free)

A small helper on your own free Cloudflare account connects Compound to Claude. After that, whatever you tell Claude in any chat lands in Compound: ticks, new objectives, study hours, notes about the day. The same helper rings your phone when Compound is closed.

1. In Compound, open **Plan** and tap **Connect Claude**, then **Set it up on Cloudflare**. Sign in, keep every setting, press deploy.
2. Open the address you get (it ends in `workers.dev`) and tap **Open Compound and connect**, or paste the address into Compound.
3. Tap **Copy the address for Claude**. On [Claude's connectors page](https://claude.ai/customize/connectors), in a browser: Add, Add custom connector, paste it, choose No sign-in, and name it Compound. The first time Claude uses it, choose Allow always.

Entries wait in the helper until Compound is open, then appear on their own. The code is in [`bell/`](bell/), with what it stores and how to remove it.

## Install

**iPhone or iPad:** open the link in Safari, tap Share, then **Add to Home Screen**.
**Android:** open the link in Chrome, tap **Install** on the banner (or ⋮ → **Install app**).
**Windows or Mac:** open the link in Chrome, Edge or Brave, then click the install icon in the address bar.

## Memories

Add photos to any day from Today or from the day's panel on the Calendar. Photos are resized to at most 1600 px (about 200 KB each), kept on the device, and shown on the Calendar (◉) and in History. Tap one for full screen, a caption, or delete. With sync on, each photo is also stored in your private `compound-sync` repo and appears on your other devices. Export files hold your ledger, not your photos; sync is what keeps photos safe across devices.

## Sync between devices

Each device keeps its own copy until you turn on **sync** (footer). Sync stores one data file in a private GitHub repo that only you can open, so your laptop, phone and iPad all show the same tasks, log, chores and goals. It is free.

1. On the device that has your data: tap **sync**, create a private repo named `compound-sync`, create a fine-grained token with *Contents: Read and write* on that repo only, paste it, tap **Connect**.
2. On each other device: tap **sync** and paste the **setup code** shown on the first device.

After that, devices sync when the app opens, a few seconds after each change, and every minute while it is open. If both devices changed the same day, both sets of tasks are kept. A backup is saved before any synced change is applied.

## Prep log in a Google Sheet (optional, free)

Compound can write each day's prep log to a sheet in your own Google Drive through a small Apps Script web app on your account. In Prep, open **Set up Google Sheet sync** and follow the steps there: make a sheet called `Compound Prep Log`, paste the script (Compound fills in a private key), deploy it as a web app (execute as you, access for anyone), and paste the web app URL back. One row per day goes to the `Log` tab, keyed by date, so editing a past day updates its row. The script only writes rows that carry your key. `tools/prep-sheet.gs` is a reference copy.

## Updates and your data

Your data lives on your device, in the browser's storage for this site. Nothing is uploaded unless you turn on one of the optional parts: sync (your private GitHub repo), the prep sheet (your Google Drive), an AI key, or the helper (your Cloudflare account).

- **Updating is automatic.** The app checks for a new version when it opens, whenever you come back to it, when the internet returns, and every 15 minutes. It updates itself when you are not typing, or shows an **Update now** button if you are. The footer shows the version. You never need to delete the app or clear website data to update.
- **Updates never delete data.** Before the first launch of each new version, Compound saves a full copy of your ledger on the device. It also saves one copy a day. To see or restore them, open **backups** in the footer. A restore saves the current state first, so it can be undone, and so can **reset all**.
- **Keep an export file.** Device backups disappear if you delete the home-screen app or clear website data. Tap **export data** every week or two and keep the file somewhere safe (Files, Drive, email to yourself). To bring it back, use **import data**. Import adds to what is already there and does not overwrite it.
- **Moving devices:** export on the old device and import on the new one. Each device keeps its own copy.

## For developers

It is a single-file PWA: `index.html` holds the app, `library.js` holds the built-in skill plans, and `service-worker.js` handles offline use (pages load from the network first, everything else from the cache). GitHub Pages deploys from `main`.

```bash
npm install
npm test
pip install playwright pillow && python -m playwright install chromium
python tests/smoke_browser.py     # every tab and main action, phone size
python tests/plan_browser.py      # the Plan page, Claude's entries, offline
python tests/features_browser.py  # v7 features
python tests/photos_browser.py    # photos and two-device photo sync
python tests/habits_browser.py    # habits: ticking, xp, streaks, board, sync merge
```

The tests run the app in jsdom. `tests/plan.test.js` and `tests/bell.test.js` cover the Plan page, the link to Claude and the helper, without needing Cloudflare. `tests/upgrade.test.js` loads ledgers saved by older versions (v5 and v6.1) into the current build and fails if any saved key or value is lost, if the pre-update backup is not an exact copy, or if a restore does not bring the data back. GitHub Actions runs these tests on every push.

Rules for changes that touch stored data:

1. Never delete or rename a stored key or field. Add new keys and fill defaults on load.
2. If stored data must change shape, raise `DATA_VERSION` and add a step to `MIGRATIONS` that keeps the old fields readable.
3. Bump `APP_VERSION`, the footer label and `CACHE_NAME` in `service-worker.js` on every release.
4. Add the old shape to `tests/upgrade.test.js` and run `npm test` before pushing.

## Licence

The code is under the [MIT licence](LICENSE). Data and fonts made by others keep their own terms.
