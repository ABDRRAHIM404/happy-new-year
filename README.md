# Happy New Year Studio

Type your name, and thousands of tiny letters swirl together into a golden
**Happy New Year** greeting — with rising lanterns, letter fireworks, and the
little strip of "code" that draws it all running at the bottom.

## How it works

- Open the page, write your name, press **Reveal my year**.
- The letters spiral in and settle into `HAPPY NEW YEAR` with your name in
  script underneath, made entirely of tiny characters.
- Move your finger or mouse through the letters — they part and spring back.
- Tap anywhere for a firework made of letters.
- **Copy share link** gives you a `?name=YourName` link that plays the
  greeting for whoever opens it.
- **Save picture** downloads the greeting as a PNG.

## Run it

It is plain HTML, CSS and JavaScript — no build step. Open `index.html`, or
serve the folder:

```bash
python3 -m http.server 8000
```

Then visit <http://localhost:8000>.

## Files

- `index.html` — page structure
- `css/styles.css` — styling
- `js/app.js` — the particle-letter engine (canvas)
