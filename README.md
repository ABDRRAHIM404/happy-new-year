# Happy New Year Studio

A black screen asks one question: **What's your name?**

After you answer, fireworks launch from below and burst — then
**Happy New Year** and your name build upward, made entirely of tiny
code letters, with lanterns rising around them.

- **Copy share link** gives you a `?name=YourName` link that plays the
  same surprise for whoever opens it.
- **Save picture** downloads the greeting as a PNG.
- Tap anywhere after the reveal for another firework.

Plain HTML, CSS and JavaScript — no build step:

```bash
python3 -m http.server 8000
```

Then visit <http://localhost:8000>.

- `index.html` — page structure
- `css/styles.css` — styling
- `js/app.js` — fireworks + particle-letter engine (canvas)
