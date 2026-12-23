import fs from 'node:fs';
import path from 'node:path';

export const DEMO_USER_STORAGE_KEY = 'nestra_v2_current_user_id';
const LEGACY_DEMO_USER_STORAGE_KEY = 'nestra_demo_current_user_id';
const OVERFLOW_LOG_PATH = path.resolve(process.cwd(), 'test-results/overflow-diagnostics.json');

export interface OverflowElementDiagnostic {
  selector: string;
  tag: string;
  width: number;
  right: number;
  overflowPx: number;
  scrollWidth: number;
  clientWidth: number;
  minWidth: string;
  display: string;
  position: string;
  parentTag: string;
  parentClass: string;
  textSample: string;
}

export interface OverflowReportEntry {
  timestamp: string;
  route: string;
  viewport: { width: number; height: number; name?: string };
  innerWidth: number;
  clientWidth: number;
  scrollWidth: number;
  overflowPx: number;
  hasOverflow: boolean;
  offenders: OverflowElementDiagnostic[];
}

export async function resetBrowserStorage(page: any): Promise<void> {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(
    async ({ canonicalKey, legacyKey }: { canonicalKey: string; legacyKey: string }) => {
      window.localStorage.removeItem(canonicalKey);
      window.localStorage.removeItem(legacyKey);
      window.localStorage.clear();
      window.sessionStorage.clear();
      if (window.indexedDB && typeof window.indexedDB.databases === 'function') {
        const dbs = await window.indexedDB.databases();
        await Promise.all(
          dbs
            .map((d) => d.name)
            .filter((name): name is string => Boolean(name))
            .map(
              (name) =>
                new Promise<void>((resolve) => {
                  const req = window.indexedDB.deleteDatabase(name);
                  req.onsuccess = () => resolve();
                  req.onerror = () => resolve();
                  req.onblocked = () => resolve();
                })
            )
        );
      }
      if ('caches' in window && typeof window.caches.keys === 'function') {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    },
    { canonicalKey: DEMO_USER_STORAGE_KEY, legacyKey: LEGACY_DEMO_USER_STORAGE_KEY }
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForRouteReady(page);
}

export async function waitForRouteReady(
  page: any,
  opts: { heading?: RegExp; testId?: string; minMainTextLength?: number; timeout?: number } = {}
): Promise<void> {
  const timeout = opts.timeout ?? 15_000;
  await page.waitForSelector('#root > *', { timeout });

  // Wait for app hydration, React.lazy Suspense / loading skeletons, and main content
  await page
    .waitForFunction(
      (minLen: number) => {
        const appReadyAttr = document.documentElement.dataset.appReady;
        if (appReadyAttr !== undefined && appReadyAttr !== 'true') return false;
        const busyCount = document.querySelectorAll('[aria-busy="true"]').length;
        if (busyCount > 0) return false;
        const main = document.querySelector('main');
        if (!main) return true;
        const textLen = (main.textContent || '').trim().length;
        return textLen >= minLen;
      },
      opts.minMainTextLength ?? 20,
      { timeout }
    )
    .catch(() => {
      // Allow specific testId/heading assertion below to emit an actionable failure message
    });

  if (opts.testId) {
    await page.getByTestId(opts.testId).first().waitFor({ state: 'visible', timeout });
  }
  if (opts.heading) {
    await page.getByRole('heading', { name: opts.heading }).first().waitFor({ state: 'visible', timeout });
  }
}

export async function switchDemoRole(page: any, userId: string): Promise<void> {
  await page.evaluate(
    ([key, legacyKey, id]: [string, string, string]) => {
      window.localStorage.removeItem(legacyKey);
      window.localStorage.setItem(key, id);
    },
    [DEMO_USER_STORAGE_KEY, LEGACY_DEMO_USER_STORAGE_KEY, userId]
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForRouteReady(page);
  await page.waitForFunction(
    (expectedUserId: string) =>
      document.documentElement.dataset.appReady === 'true' &&
      document.documentElement.dataset.currentUser === expectedUserId,
    userId,
    { timeout: 15_000 }
  );
}

export async function waitForDbPersisted(page: any, timeout = 10_000): Promise<void> {
  await page.waitForFunction(
    () => {
      const targetRev = Number(document.documentElement.dataset.dbRev || '0');
      const persistedRev = Number(document.documentElement.dataset.dbPersistedRev || '0');
      return targetRev > 0 && persistedRev >= targetRev;
    },
    undefined,
    { timeout }
  );
}

export async function collectOverflowDiagnostics(
  page: any,
  route: string,
  viewport: { width: number; height: number; name?: string }
): Promise<OverflowReportEntry> {
  const raw = await page.evaluate(() => {
    const docEl = document.documentElement;
    const innerWidth = window.innerWidth;
    const clientWidth = docEl.clientWidth;
    const scrollWidth = docEl.scrollWidth;
    const overflowPx = Math.max(0, scrollWidth - clientWidth);
    const offenders: any[] = [];

    if (overflowPx > 1) {
      const elements = Array.from(document.querySelectorAll('body *'));
      for (const el of elements) {
        const htmlEl = el as HTMLElement;
        const rect = htmlEl.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.right > clientWidth + 2 || htmlEl.scrollWidth > htmlEl.clientWidth + 2) {
          const style = window.getComputedStyle(htmlEl);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          const parent = htmlEl.parentElement;
          const idPart = htmlEl.id ? `#${htmlEl.id}` : '';
          const classPart =
            typeof htmlEl.className === 'string' && htmlEl.className.trim()
              ? `.${htmlEl.className.trim().split(/\s+/).slice(0, 4).join('.')}`
              : '';
          offenders.push({
            selector: `${htmlEl.tagName.toLowerCase()}${idPart}${classPart}`,
            tag: htmlEl.tagName.toLowerCase(),
            width: Math.round(rect.width),
            right: Math.round(rect.right),
            overflowPx: Math.round(Math.max(rect.right - clientWidth, htmlEl.scrollWidth - htmlEl.clientWidth)),
            scrollWidth: Math.round(htmlEl.scrollWidth),
            clientWidth: Math.round(htmlEl.clientWidth),
            minWidth: style.minWidth,
            display: style.display,
            position: style.position,
            parentTag: parent ? parent.tagName.toLowerCase() : '',
            parentClass: parent && typeof parent.className === 'string' ? parent.className.slice(0, 80) : '',
            textSample: (htmlEl.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60),
          });
        }
      }
      offenders.sort((a, b) => b.overflowPx - a.overflowPx);
    }

    return { innerWidth, clientWidth, scrollWidth, overflowPx, offenders: offenders.slice(0, 15) };
  });

  const entry: OverflowReportEntry = {
    timestamp: new Date().toISOString(),
    route,
    viewport,
    innerWidth: raw.innerWidth,
    clientWidth: raw.clientWidth,
    scrollWidth: raw.scrollWidth,
    overflowPx: raw.overflowPx,
    hasOverflow: raw.overflowPx > 2,
    offenders: raw.offenders,
  };

  try {
    fs.mkdirSync(path.dirname(OVERFLOW_LOG_PATH), { recursive: true });
    const existing: OverflowReportEntry[] = fs.existsSync(OVERFLOW_LOG_PATH)
      ? JSON.parse(fs.readFileSync(OVERFLOW_LOG_PATH, 'utf8') || '[]')
      : [];
    existing.push(entry);
    fs.writeFileSync(OVERFLOW_LOG_PATH, JSON.stringify(existing, null, 2));
  } catch {
    // Non-fatal diagnostics write error
  }

  return entry;
}

export function attachConsoleErrorGuard(page: any): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err: Error) => errors.push(`PAGEERROR: ${err.message}`));
  page.on('console', (msg: any) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (
        !text.includes('WebSocket') &&
        !text.includes('tile.openstreetmap.org') &&
        !text.includes('tiles.openfreemap.org') &&
        !text.includes('ERR_NAME_NOT_RESOLVED') &&
        !text.includes('Failed to load resource: net::ERR_')
      ) {
        errors.push(`CONSOLE_ERROR: ${text}`);
      }
    }
  });
  return errors;
}
