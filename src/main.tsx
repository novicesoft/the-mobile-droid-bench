import '@fontsource/share-tech-mono';
import { createRoot } from 'react-dom/client';
import { Firmware, type FirmwareData } from './core/firmware';
import { DroidEngine } from './sim/engine';
import { App } from './ui/App';
import './ui/styles.css';

async function start(): Promise<void> {
  const root = document.getElementById('root')!;
  try {
    const [{ default: data }, stage, workshop] = await Promise.all([
      import('./core/generated/circuits.json'),
      DroidEngine.create(),
      DroidEngine.create(),
    ]);
    createRoot(root).render(
      <App
        firmware={new Firmware(data as unknown as FirmwareData)}
        stage={stage}
        workshop={workshop}
      />,
    );
  } catch (error) {
    console.error(error);
    root.innerHTML =
      '<p class="splash">The workbench could not be loaded. Check your internet connection and reload the page. It needs a browser from 2023 or later.</p>';
  }
}

/** Lets the app open without a connection once it has been loaded. */
async function goOffline(): Promise<void> {
  await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  const { active } = await navigator.serviceWorker.ready;
  // Phones start with a view that does not use this font yet.
  await document.fonts.load('1em "Share Tech Mono"');
  const files = performance
    .getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((url) => url.startsWith(location.origin));
  active?.postMessage([location.origin + import.meta.env.BASE_URL, ...new Set(files)]);
}

void start().then(() => {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void goOffline().catch(console.warn);
});
