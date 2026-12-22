# Shared picks sync

A small Cloudflare Worker that lets a few people share their picks from a static page. One KV namespace, no database, no accounts.

This folder is the server side and its operating scripts. The page in `starter/` does not call it yet: connecting the two means sending the requests below.

## API

| Call | Result |
|---|---|
| `GET /api/picks` | Everyone's picks |
| `PUT /api/picks/<Name>` with `{ids, base, baseAt, confirm}` | Saves one person's list, returns everyone's |

Every call needs the header `X-Picks: 1`. `ids` is the list now, `base` is the list this device last saw, and `baseAt` is that copy's `updatedAt` time (0 at first). The last write wins per pick, not per list.

## How it protects data

- A save that would drop most of a list is ignored unless it sends `confirm: true`.
- The old list is copied aside before a pick is removed, and kept for 14 days.
- One switch freezes saving or turns the API off without a deploy (`ctl:mode` set to `on`, `readonly` or `off`).
- Restores print a plan and change nothing without `--apply`.

## Open mode

With no `SYNC_KEY` secret, anyone who has the site's address can read and change the lists. That suits a short-lived family or friends page where nothing is sensitive. To require a key, run `npx wrangler secret put SYNC_KEY` (12 characters or more) and have the page send it as a bearer token. The origin and header checks stop other websites, not a person with a script.

If something goes wrong, follow `RUNBOOK-data-safety.md`.

## Setup

1. Edit `config.js`: the names, and the date stored picks expire.
2. Copy `wrangler.example.jsonc` to `wrangler.jsonc` and set the Worker name.
3. Run `npx wrangler kv namespace create PICKS` and paste the printed id into `wrangler.jsonc`.
4. Put your page in `public/`.

## Run it

```bash
npm test
```

```bash
node scripts/deploy-safe.mjs <worker>.<subdomain>.workers.dev
```

The deploy script runs the tests, backs up KV, deploys, then checks the live site and compares it with the backup.

```bash
scripts/restore-safe.sh
```

Backups go to `~/Documents/picks-backups/` (change with `BACKUP_DIR`). They hold names, so keep them out of the repo.

The Worker tests run in Node with a fake KV. The deploy and restore scripts have no automated tests here, so rehearse them with `wrangler dev` before relying on them.
