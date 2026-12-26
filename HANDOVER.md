# Handover

State on 27 December 2026, branch `improve/render-quality-and-speed`. All work is on this branch; `main` is unchanged.

## Run

`python trellis_server.py`, then open http://localhost:8000. No build step and no npm. Settings go in `.env` (see README); the app works without any key. Users, designs and the company's data are in `data/studio.db`, which is not in git.

**Before the first start with this version**, make a copy: `python accounts.py backup FILE`. The server changes the database to version 2 when it starts, and older code refuses that version. A server that is already running must be restarted, or the company app and homes in the account are missing.

## New

- **Items**: turn buttons and a ring to drag, type, size, own measurements, TV brand, colour and frame colour for each item. Many more kinds of sofa, bed, chair, table, window, door and TV, and event items such as mandaps, stages, gates and sound.
- **Walls**: click one to give it a colour and a finish; "Match the furniture" picks a colour.
- **By words**: the same changes in English, Hindi and Hinglish, without a key.
- **Company app** at `/admin.html`: price master, enquiries, calendar, events, quotes, clients, vendors, staff.
- **Start page**, custom house of 1 to 4 BHK, event venue from a plan with a number of guests, walking through the whole home, homes in the account.
- **Suggestions for a budget** (`advisor.js`): up to three plans that grow with the money, questions about style, people and what matters, and Premium and Luxury quality. When a room has everything, it says so.
- **Room logic**: suggested things never stand inside each other; doors and cupboards can open and there is a way to walk to beds, sofas and cupboards. Things added by hand or by words look for such a place first (`stopsUse` in `studio.js`).
- **Plans without sizes**: a guess from the doors, corrected by the size of one room or the plot.

README has the file table, the price order and how the first owner is made. What event companies ask for: `docs/event-research.md`. Results of the plan test: `docs/ghar-test/`.

## Tests

All pass on 27 December: 24 files in `tests/*.js` and 4 in `tests/*_test.py`. Commands are in the README. `tests/palette.js` measures time, so run it when the computer is quiet.

Also tried by hand in Edge without a window, on a copy with an empty database: every change above by mouse and by words, undo, reload, share link, designs of the version before, the hall, a new price reaching the studio, a request for a quote reaching the company app, a 2 BHK house, a JPG plan up to the check screen, Hindi, and a 390 pixel wide screen.

## Not done, or known to be wrong

- Slanted and curved walls in a plan are not built.
- A guessed size can be well off. It is marked, and one known room size corrects it.
- L and U shaped sofas and desks count as a full rectangle when the app looks for overlaps, also in the open part.
- The app's own prices are samples. Premium and Luxury change the price, not the look of the 3D model.
- In the banquet hall the suggestions check overlaps, stage, aisle and entrance, but not every walkway.
- "sofa ko khidki ke paas rakho" (put it near something) is not understood.
- "sofa hata do" with several sofas asks which one.
- Asking for a quote sends no email or message; the company sees it in its app.
- The room editor keeps a little memory each time a design is opened.
- Not tested: a real phone, a real Groq key, a public server with HTTPS, many people at once.

## Rules to keep

- Raise `?v=` in `index.html` (and `admin.html`) for every changed js or css file; the server lets browsers keep them for a year.
- New interface texts need a line in `HINDI` in `language.js`. The company app is English only.
- Never rename or remove an item id in the catalogue: old designs and the price master use them.
- A new js or css file must be linked in the page; `tests/page.js` checks that, and the order.
- `planread.js` runs in a worker started from its own script tag, so that tag must stay.
- Limits for walls, openings and rooms must agree in `planread.js`, `planscreen.js` and `home.js`; a test checks this.
