export const DEMO_USER_STORAGE_KEY = 'nestra_demo_current_user_id';

export async function resetBrowserStorage(page: any): Promise<void> {
  await page.goto('/');
  await page.evaluate(async () => {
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
  });
  await page.reload({ waitUntil: 'networkidle' });
}

export async function switchDemoRole(page: any, userId: string): Promise<void> {
  await page.evaluate(
    ([key, id]: [string, string]) => {
      window.localStorage.setItem(key, id);
    },
    [DEMO_USER_STORAGE_KEY, userId]
  );
  await page.reload({ waitUntil: 'networkidle' });
}

export function attachConsoleErrorGuard(page: any): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err: Error) => errors.push(`PAGEERROR: ${err.message}`));
  page.on('console', (msg: any) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('WebSocket') && !text.includes('tile.openstreetmap.org')) {
        errors.push(`CONSOLE_ERROR: ${text}`);
      }
    }
  });
  return errors;
}
