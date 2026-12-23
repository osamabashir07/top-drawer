# Top Drawer

A small web app for keeping text notes. Every note is a file in a drawer: you write one, find it again, change it or delete it.

**Try it online:** https://top-drawer.up.railway.app

There is no sign-in, so everyone who opens that link shares the same notes. Please don't write anything private there.

![Top Drawer on a laptop, with the files on the left and the open note on the right](docs/laptop.png)

<img src="docs/phone.png" alt="Top Drawer on a phone, showing the list of files" width="300" />

## What it does

- Create, read, edit and delete notes. Each one has a title and text.
- List every note with its first line and when it was last edited.
- Search in titles and text. Sort by last edited or by title.
- Turn text files into notes, by picking them or dropping them on the page. Download a note as a text file.
- Ask first before deleting a note, and before leaving a note with unsaved changes.
- Keep what you typed when the server can't be reached, and say what went wrong.
- Say so when a note was changed or deleted in another tab or by somebody else, and keep what you typed.
- Show Arabic and other right-to-left text the right way round, also next to English lines in the same note.
- Work on laptops and phones, and with only a keyboard: `N` for a new note, `/` to search, `Ctrl + S` to save.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer. The database is one file that is made on the first start, so there is nothing else to set up.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The page updates by itself when you change the code.

To run the finished version, the way it runs online:

```bash
npm install
npm run build
npm start
```

Open http://localhost:3000.

With Docker instead of Node.js:

```bash
docker compose up --build
```

Open http://localhost:3000. The notes are kept in a Docker volume, so they are still there after a rebuild.

| Setting | Default | What it is |
| --- | --- | --- |
| `PORT` | `3000` | The port of the server |
| `DB_FILE` | `data/notes.db` | Where the database file is kept |

## How it is built

- **Front end:** Vue 3 and Vue Router, built with Vite. The CSS is written by hand. There is no state library, because one shared list of notes is all the app needs.
- **Back end:** a REST API in Express 5, so the front and the back are both JavaScript.
- **Database:** SQLite, using the version that comes with Node.js. There is no database server to install.
- **One server for both:** Express also hands out the built Vue app, so there is one thing to deploy and no CORS to set up.

Only Express is needed while the app runs. The other packages are used to build it, so they are listed as development packages and stay out of the Docker image.

```
client/                 the Vue app
  src/App.vue             the drawer and the open note, side by side
  src/router.js           which address shows what
  src/useNotes.js         the shared list: load, save and delete
  src/api.js              every call to the server
  src/components/         the drawer, the note, the question box and the icons
server/                 the API
  index.js                starts the server
  app.js                  the addresses, the checks and the errors
  noteStore.js            all the SQL
  database.js             opens the file and makes the table
  app.test.js             the tests of the API
e2e/                    the tests in a real browser
.github/workflows/      the same checks for GitHub Actions
```

### Where it runs

The online version runs on [Railway](https://railway.com), which builds the `Dockerfile` in this repository. SQLite keeps everything in one file, so the host has to keep that file: it is on a volume at `/data`, and the notes are still there after a new version goes online. Vercel and Netlify don't keep files that an app writes, so they would need a separate database.

### The API

| Request | What it does | Answers |
| --- | --- | --- |
| `GET /api/notes` | All notes, last edited first | 200 |
| `GET /api/notes/:id` | One note | 200, 404 |
| `POST /api/notes` | Creates a note from `{ "title", "content" }` | 201, 400, 413 |
| `PUT /api/notes/:id` | Changes a note | 200, 400, 404, 409, 413 |
| `DELETE /api/notes/:id` | Deletes a note | 204, 404 |

A title is required and can have up to 120 characters. The text can have up to 20,000. When something is wrong, the answer is one sentence that the app can show as it is: `{ "error": "This note no longer exists." }`.

`PUT` can also send the `updatedAt` of the version that was opened. If the note was saved by somebody else since then, the answer is 409 with their version, and nothing is overwritten.

### Tests

```bash
npm test            # the API
npm run test:ui     # the whole app in Chrome, on a laptop and a phone size
```

Both use a database in memory, so your own notes are never touched. To use Edge instead of Chrome, set `TEST_BROWSER=msedge`.

The same checks are set up for GitHub Actions, together with one for Docker: build the image, start it, save a note, replace the container and see if the note is still there.

## Development process

I made this with [Claude Code](https://claude.com/claude-code), an AI tool that writes and runs code. It wrote most of the code here. I gave it the task and my own rules for how an app should look and read, then asked it to check itself against the task and go further. Three examples:

### 1. The design

**Prompt:** the task page, plus my feedback from earlier projects, which Claude Code keeps as notes and reads before it starts. Two of those, in my own words: "less sloppy and less vibe coded" and "easy to notice and catch the information". Another one was that this must not make it look basic or old-fashioned.

**Output:** a drawer of hanging files instead of the usual grid of cards. Each note is a file with its title on the label, and the open note is a sheet of paper next to it.

**Changed:** on a phone, the files showed through the open note, the shadows made the white labels look dirty and long titles were cut off. Now the open note covers the files, the shadows are much lighter and long titles wrap.

**Why:** the drawer is there to help you find a note. Where it got in the way of reading, reading won.

### 2. Two people saving the same note

**Prompt:** "make sure you followed their instructions and even make it better than they asked"

**Output:** a comparison with the task page, and three additions: text files in and out, a warning when a note was changed somewhere else, and automatic tests in a real browser.

**Changed:** in the first version, two tabs with the same note open would overwrite each other without a word. Now the app sends the time of the version it opened. If the server has a newer one, it answers 409 with that note instead of saving over it. An API test and a browser test both change a note behind the app's back and check that nothing gets lost.

**Checked again:** I also asked for a test by a second Claude session that had not written the code. It found a case the first one had missed: when somebody else had deleted the note, every save failed and the text was stuck. Now the app says so, and saving again keeps the text as a new note. This has its own browser test, which fails on the old version.

**Why:** losing text without telling you is the worst thing a notes app can do. A screen to merge both versions would be the next step, but that is a lot of code for a small app, so saving a second time keeps yours.

### 3. A test that was wrong

**Prompt:** the same one.

**Output:** browser tests for a laptop and a phone size. One of them failed on the laptop size and passed on the phone size, with the same code.

**Changed:** the app was right and the test was wrong. It refreshed the page as soon as the Save button turned grey, but the button is also grey while a note is still being saved. The test now waits for "Edited just now", which only shows after the server has answered.

**Why:** a test that passes by luck can hide a real mistake, so the cause had to be found instead of running it again.

## What I would add next

- **Sign-in**, so everyone has their own drawer. Right now everyone who opens the app sees the same notes.
- **Search on the server** once there are thousands of notes, so the browser doesn't have to load them all.
