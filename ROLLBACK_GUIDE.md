# NESTRA — Rollback Guide

## 1. Vercel Deployment Rollback (Instant)
1. Open Vercel Dashboard → Project `NESTRA` → **Deployments**.
2. Locate the last known-good **Production / Preview** deployment.
3. Click **`…` → Promote to Production** (or **Instant Rollback**).
4. Verify `/`, `/tim-kiem`, `/ban-do`, `/doi-tac`, and `/sw.js` load cleanly.

## 2. Service Worker Emergency Kill-Switch
If any client experiences stale cached chunks after a bad release:
1. Set `VITE_ENABLE_SW=false` in Vercel Environment Variables and redeploy.
2. On next load, `App.tsx` automatically unregisters NESTRA's Service Worker registration cleanly without touching other apps or IndexedDB user data.

## 3. Local Demo Data Recovery
- Never auto-wipe user IndexedDB state on error.
- Use **Admin → Dữ liệu → Export JSON** before risky schema migrations.
- Use **Reset Demo Data** (requires confirmation) only when intentionally resetting local sample state.

## 4. Database Rollback (Future Commercial Production)
- Keep all Drizzle migrations backward-compatible (expand → backfill → switch → contract).
- Restore from the latest automated PostgreSQL snapshot if a destructive migration fails.
