// Starter templates for the Team Studio. Plain HTML, CSS and JS so the live preview works without a build step.
const BLANK = [
  ['index.html', '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Our project</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main>\n    <h1>Hello DARTELM</h1>\n    <p>We are editing this page together as a team.</p>\n    <button id="btn">Click me</button>\n  </main>\n  <script src="script.js"></script>\n</body>\n</html>\n'],
  ['style.css', 'body {\n  font-family: system-ui, sans-serif;\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  background: #f4f6fb;\n  color: #0f172a;\n}\n\nbutton {\n  padding: 10px 18px;\n  border: 0;\n  border-radius: 999px;\n  background: #e3a72f;\n  font-weight: 700;\n  cursor: pointer;\n}\n'],
  ['script.js', "const btn = document.getElementById('btn')\nlet count = 0\nbtn.addEventListener('click', () => {\n  count += 1\n  btn.textContent = `Clicked: ${count}`\n})\n"],
  ['README.md', '# Project\n\nWrite your notes, task list and decisions here.\n'],
]

const LANDING = [
  ['index.html', '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Product name</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <header class="nav">\n    <strong>Product</strong>\n    <a class="btn" href="#signup">Get early access</a>\n  </header>\n  <section class="hero">\n    <h1>One clear sentence about what it does.</h1>\n    <p>Who it is for and the one problem it solves.</p>\n    <a class="btn big" href="#signup">Join the waitlist</a>\n  </section>\n  <section class="features">\n    <article><h3>Fast</h3><p>Explain the first benefit.</p></article>\n    <article><h3>Simple</h3><p>Explain the second benefit.</p></article>\n    <article><h3>Yours</h3><p>Explain the third benefit.</p></article>\n  </section>\n  <section id="signup" class="signup">\n    <h2>Be the first to try it</h2>\n    <form id="form"><input type="email" placeholder="you@example.com" required><button class="btn">Notify me</button></form>\n    <p id="thanks" hidden>Thanks! We will be in touch.</p>\n  </section>\n  <script src="script.js"></script>\n</body>\n</html>\n'],
  ['style.css', '* { box-sizing: border-box; }\nbody { margin: 0; font-family: system-ui, sans-serif; color: #0f172a; background: #fff; }\n.nav { display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; }\n.btn { display: inline-block; padding: 10px 18px; border-radius: 999px; background: #0f172a; color: #fff; text-decoration: none; border: 0; font-weight: 700; cursor: pointer; }\n.btn.big { padding: 14px 26px; background: #e3a72f; color: #0f172a; }\n.hero { text-align: center; padding: 72px 24px; background: linear-gradient(180deg, #eef4ff, #fff); }\n.hero h1 { font-size: clamp(28px, 5vw, 48px); margin: 0 auto 12px; max-width: 720px; }\n.features { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; padding: 32px 24px; max-width: 960px; margin: 0 auto; }\n.features article { padding: 20px; border: 1px solid #e5e7eb; border-radius: 16px; }\n.signup { text-align: center; padding: 48px 24px; }\n.signup form { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }\n.signup input { padding: 12px 16px; border-radius: 999px; border: 1px solid #cbd5e1; min-width: 240px; }\n'],
  ['script.js', "document.getElementById('form').addEventListener('submit', (event) => {\n  event.preventDefault()\n  event.target.hidden = true\n  document.getElementById('thanks').hidden = false\n})\n"],
  ['README.md', '# Landing page\n\n- [ ] Write the headline\n- [ ] Pick three benefits\n- [ ] Connect the waitlist form\n'],
]

const PORTFOLIO = [
  ['index.html', '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Your Name · Portfolio</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main>\n    <section class="intro">\n      <h1>Your Name</h1>\n      <p>Developer and designer. I build small, useful products.</p>\n      <button id="theme">Toggle dark mode</button>\n    </section>\n    <h2>Selected work</h2>\n    <div class="grid">\n      <a class="card" href="#"><h3>Project one</h3><p>What it is and your role.</p></a>\n      <a class="card" href="#"><h3>Project two</h3><p>What it is and your role.</p></a>\n      <a class="card" href="#"><h3>Project three</h3><p>What it is and your role.</p></a>\n    </div>\n    <h2>Contact</h2>\n    <p>hello@example.com</p>\n  </main>\n  <script src="script.js"></script>\n</body>\n</html>\n'],
  ['style.css', ':root { --bg: #ffffff; --fg: #0f172a; --card: #f4f6fb; }\n.dark { --bg: #0b1222; --fg: #e2e8f0; --card: #162033; }\nbody { margin: 0; font-family: system-ui, sans-serif; background: var(--bg); color: var(--fg); transition: background .2s, color .2s; }\nmain { max-width: 820px; margin: 0 auto; padding: 48px 24px; }\n.intro h1 { font-size: 40px; margin: 0; }\nbutton { margin-top: 12px; padding: 8px 14px; border-radius: 999px; border: 1px solid currentColor; background: transparent; color: inherit; cursor: pointer; }\n.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }\n.card { display: block; padding: 18px; border-radius: 14px; background: var(--card); color: inherit; text-decoration: none; }\n.card:hover { outline: 2px solid #e3a72f; }\n'],
  ['script.js', "document.getElementById('theme').addEventListener('click', () => {\n  document.body.classList.toggle('dark')\n})\n"],
  ['README.md', '# Portfolio\n\nReplace the three cards with your real projects.\n'],
]

const DOCS = [
  ['README.md', '# Project plan\n\n## Goal\nWhat are we building and for whom?\n\n## Team\n- Name: role\n\n## Links\n- Design:\n- Repository:\n'],
  ['docs/roadmap.md', '# Roadmap\n\n## Week 1\n- [ ] Define the first version\n\n## Week 2\n- [ ] Build the core feature\n\n## Week 3\n- [ ] Test with 10 people\n'],
  ['docs/decisions.md', '# Decisions\n\nWrite one line per decision, with the date and why.\n\n- 2026-01-01: Example decision, because...\n'],
  ['docs/meeting-notes.md', '# Meeting notes\n\n## Date\n- Attendees:\n- Notes:\n- Next steps:\n'],
]

export const STUDIO_TEMPLATES = [
  { key: 'blank', files: BLANK },
  { key: 'landing', files: LANDING },
  { key: 'portfolio', files: PORTFOLIO },
  { key: 'docs', files: DOCS },
]
