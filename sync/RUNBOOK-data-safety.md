# Runbook: protecting saved picks

Run these from `sync/`, with `wrangler.jsonc` in place. Rehearse with `--local` against `wrangler dev` before you need them.

## Something looks wrong

1. Stop writes. Reads keep working.

```bash
npx wrangler kv key put ctl:mode readonly --binding PICKS --remote
```

2. Take a backup.

```bash
node scripts/picks-data.mjs dump --remote
```

3. See the versions kept for each person, using the file the backup printed.

```bash
node scripts/picks-data.mjs show --file <backup-file>
```

4. Preview a restore to a time before the damage. Without `--apply` nothing changes.

```bash
scripts/restore-safe.sh --before <time-before-damage>
```

Add `--apply` to write it. The script switches sync off, takes another backup, asks you to confirm, restores, and leaves sync off.

5. Turn sync back on, then tell people to reload.

```bash
npx wrangler kv key put ctl:mode on --binding PICKS --remote
```

## The Worker code is the problem

Roll back to a named version. A rollback does not change saved picks.

```bash
npx wrangler versions list
```

```bash
npx wrangler rollback <version-id>
```

## Stop everything

```bash
npx wrangler kv key put ctl:mode off --binding PICKS --remote
```

## Limit

If the KV namespace itself is deleted, only your backup files and the phones hold the data.
