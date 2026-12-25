# oqu.garden

Personal website of Dmytro Taran (oqu), and the home of Marble. `CLAUDE.md` is a symlink to
this file: edit `AGENTS.md`.

## What is here

- `index.html`, `style.css`, `oqu.js`, `img/`: the home page. Finished; leave it alone unless
  asked.
- `marble/`: Marble, a growing world of marble islands, served at `/marble/`. This is where
  most work happens. **Read `MARBLE.md` first**: vision, visual rules, engine, authoring,
  decisions made, next steps.
- `tools/`: development helpers, not published.

## Ground rules

- Plain HTML, CSS and JavaScript modules. No framework, build step, dependencies or
  `package.json`. The site moved off Next.js and Tailwind on purpose.
- Keep it simple. Remove code that nothing uses any more, along with the thing it served.
- Marble must keep working when its folder is copied elsewhere: relative paths only.

## Hosting

Vercel deploys every push: `main` to oqu.garden, other branches to a preview.

- Files are served from the repository root as they are. Never add a top-level `public/`
  folder: Vercel would serve only that and the home page would vanish.
- `.vercelignore` lists what stays unpublished. Add new docs and tooling to it.
- `vercel.json` turns framework detection off. If a deployment fails before building, check
  Node.js Version in the Vercel project settings; a retired version blocks even static sites.

## Working with the owner

1. Work on a branch. Look at the result yourself first; for Marble, use
   `node tools/marble-shot.cjs` and open the images.
2. Push, wait for Vercel, and give a **direct preview link** to the page that changed (for
   Marble, ending in `/marble/`). Every push, without being asked. They review on an iPhone.
3. Push to `main` only when they say so, as **one squashed commit** without a merge commit.
   Afterwards, reset the working branch to `main`.
4. The Marble studio never goes live on `main`. When asked to push, first unplug it: remove its
   import from `marble/main.js`, so it is neither loaded nor shown. Keep all of its code in
   `marble/studio/`; the owner loves it.

The branch's preview address stays the same between pushes. Read it from Vercel's check, since
long branch names get shortened:

```bash
gh api repos/AgentParsley/oqu.garden/commits/$(git rev-parse HEAD)/check-runs \
  --jq '.check_runs[].output.summary' | grep -oE '[a-z0-9-]+\.vercel\.app' | head -1
```

Cloud sessions usually cannot open the site or its previews, so say what was checked locally
and what was not.

When the owner makes a decision or shows a preference that will outlast the conversation, write
it down: here if it is about working together, in `MARBLE.md` if it is about the world.
