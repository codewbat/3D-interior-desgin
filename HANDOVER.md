# Handover

State on 24 December 2026, branch `improve/render-quality-and-speed`. Everything is on this one branch; `main` is unchanged.

## Run

`python trellis_server.py`, then open http://localhost:8000. No build step and no npm. Settings go in `.env` (see README); the app works without any key. Users and their designs are in `data/studio.db`, which is not in git.

## What is there

- Eight room types, the item catalogue, budget solver, typed commands in English, Hindi and Hinglish, undo, sharing, walking inside, before and after, vendor rates, accounts, Hindi interface.
- **Home from a plan**: PDF or picture, a screen to check it, the whole home in 3D, each room opened as an ordinary design, and the data as JSON. Files: `planread.js` (walls, doors, rooms, scale), `planwords.js` (names and sizes in a picture), `planscreen.js` (check screen), `home.js` (the home).

README has the full file table. Results and pictures of the plan test: `docs/ghar-test/`.

## Tests

All pass: 14 files in `tests/*.js` (489 checks), `tests/server_test.py`, `tests/account_test.py`. Commands are in the README. `tests/palette.js` measures time, so run it when the computer is quiet.

Tested by hand in Edge with the government PMAY PDF (pages 2, 4, 6) and a sample plan. Page 4: 8 of 8 rooms with names, most sizes within 2 to 4 cm; Balcony 6 cm short, Wash 11 cm too narrow and its door read as an open passage (marked for checking).

## Not done, or known to be wrong

- Only straight walls along the page. No slanted or curved walls.
- Grainy scans give names but no sizes; the user has to measure one length.
- Homes are only in the browser, not in the account. On another device their rooms are ordinary designs.
- No walking through the whole home.
- The room editor keeps a little memory each time a design is opened.
- Two homes from the same PDF get the same suggested name.
- Not tested: a real phone, a real Groq key with `openai/gpt-oss-120b`.

## Next ideas

Homes in the account, walking through the whole home, placement rules, a first page to choose what to make, a chat that knows the room.

## Rules to keep

- Raise `?v=` in `index.html` for every changed js or css file; the server lets browsers keep them for a year.
- New interface texts need a line in `HINDI` in `language.js`.
- `planread.js` runs in a worker started from its own script tag, so that tag must stay.
- Limits for walls, openings and rooms must agree in `planread.js`, `planscreen.js` and `home.js`; a test checks this.
