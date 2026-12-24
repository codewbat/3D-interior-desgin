# 3D Room Studio

Design a banquet hall, office, living room, bedroom, cafe or custom room in 3D, in the browser, with a live price.

## Run

```bash
python trellis_server.py
```

Open http://localhost:8000. The server needs only Python's standard library.

## Test

```bash
for f in tests/*.js; do node "$f"; done   # in PowerShell: Get-ChildItem tests/*.js | ForEach-Object { node $_ }
python tests/server_test.py
python tests/account_test.py
```

## Files

| File | Purpose |
|---|---|
| `rooms.js` | Room types: size, starting items, cameras, ideas |
| `furniture.js` | Item catalogue: model, size, price, search words |
| `models.js` | Hall models |
| `budget.js` | Prices and the budget solver |
| `commands.js` | Typed requests in English, Hindi and Hinglish |
| `studio.js` | Saving, undo, selecting, dragging, sharing |
| `app.js` | 3D scene, option panels, start-up |
| `shape.js` | L-shaped rooms and inner walls |
| `facts.js` | The room summary that can be typed over: size, area, tables, seats |
| `tools.js` | Hand (only look) or Edit (click and drag) |
| `materials.js` | Wood, marble and fabric surfaces, from `assets/textures` |
| `rates.js` | Vendor rate lists, and their CSV sheets |
| `palette.js` | Colours from a photo |
| `compare.js` | Before and after |
| `walk.js` | Walking through the room |
| `planread.js` | Finds walls, doors, windows, rooms and the scale in the picture of a plan |
| `planwords.js` | Reads room names and sizes in a picture, in the browser (Tesseract.js) |
| `planscreen.js` | Choosing the PDF or picture, and the screen to check and correct the plan |
| `home.js` | The whole home in 3D; every room is an ordinary design. Data as JSON |
| `language.js` | Hindi interface; add new texts to `HINDI` |
| `account.js` | Sign in, and copying designs to the account |
| `accounts.py` | Accounts and saved designs on the server (SQLite) |
| `trellis_server.py` | Files, language model, text to 3D |
| `docs/3D-Room-Studio.pdf` | Features, architecture, security, costs and next steps |

The scene is made of named parts (`scenePart` in `app.js`). A part is rebuilt only when the values passed to it change, so list every value a part depends on.

A feature file adds itself with `Hooks.setup.push(...)` and listens for `studio:opened`, `studio:changed` and `studio:saved`. A new field in the scene needs a default in `app.js`, a check in `cleanState()` and a line in `describeChanges()`.

## Settings (environment or `.env`)

| Name | Use |
|---|---|
| `GROQ_API_KEY` | Optional (`.env` works). Lets a language model read hall requests the browser could not |
| `HF_TOKEN` | Optional (`.env` works). Hugging Face token for text to 3D |
| `GROQ_MODEL` | Environment only. Default `openai/gpt-oss-120b` |
| `HOST`, `PORT` | Environment only. Default `127.0.0.1`, `8000` |
| `ALLOWED_HOSTS` | Environment only. Your site's names, separated by commas |
| `STUDIO_DB` | Environment only. Database file, default `data/studio.db` |
| `STUDIO_REGISTRATION` | Environment only. `0` stops new accounts |
| `STUDIO_HTTPS` | Environment only. `1` when visitors reach the site by HTTPS |
| `STUDIO_TRUST_PROXY` | Environment only. `1` when a proxy of yours sets `X-Forwarded-For` and `X-Forwarded-Proto` |
| `STUDIO_ALLOW_HTTP` | Environment only. `1` allows signing in over plain HTTP from other computers. Not safe on a public network |

## Accounts

The studio works without an account. With one, designs are also kept in the server's database, and a design changed on two devices at once is kept as two designs. Own 3D files (.glb) stay on the device. Behind a proxy, pass the original `Host` header on and set `STUDIO_TRUST_PROXY=1`, or sign-in is refused.

```bash
python accounts.py reset-password NAME   # there is no reset by email
python accounts.py backup FILE           # safe while the server runs
```

Text to 3D also needs `pip install gradio_client`, and the language model `pip install groq`. Neither has been tested with real keys yet. For a public site, put the server behind Nginx or Caddy with HTTPS.

The app's own prices are samples, not vendor quotations. Type real ones in under the total: Prices used in this design.

Wood, stone and fabric pictures are from [Poly Haven](https://polyhaven.com) (CC0).

## Home from a plan

Designs window, "Home from a plan", then a PDF, PNG or JPG. The file is read in the browser and is not uploaded; the reading code (PDF.js and Tesseract.js, both Apache-2.0) comes from jsdelivr the first time, about 7 MB. Homes are kept only on the device, not in the account.

Known limits: only straight walls along the page, and all measurements so far come from three government flats and one sample plan.
