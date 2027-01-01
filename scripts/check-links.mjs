// Opens the links in the guide. Fails only on links that are clearly gone (404, 410 or no such host).
// Many sites refuse automated visits, so refusals are listed for a person to check.
import { GUIDE, SOURCES } from './guide.mjs';

const links = new Set([
  ...SOURCES.map(([, , url]) => url),
  ...[...GUIDE.matchAll(/href="(https:[^"]+)"/g)].map((m) => m[1]),
]);
const gone = [];
const unsure = [];
await Promise.all(
  [...links].map(async (url) => {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(30000),
        headers: { 'user-agent': 'og-image-builder link check' },
      });
      await res.body?.cancel();
      if ([404, 410].includes(res.status)) gone.push(`${res.status}  ${url}`);
      else if (!res.ok) unsure.push(`${res.status}  ${url}`);
    } catch (error) {
      (error.cause?.code === 'ENOTFOUND' ? gone : unsure).push(`${error.cause?.code ?? error.name}  ${url}`);
    }
  }),
);
if (unsure.length) console.log(`Could not confirm (check by hand):\n  ${unsure.join('\n  ')}\n`);
if (gone.length) {
  console.error(`Broken:\n  ${gone.join('\n  ')}`);
  process.exit(1);
}
console.log('No broken links found.');
