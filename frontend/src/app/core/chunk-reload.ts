/**
 * A tab left open across a deploy keeps the chunk names it loaded with. When a
 * lazy route asks for a chunk the new deploy no longer has, the request 404s and
 * the click silently does nothing. Reload once so the tab picks up the new build.
 */
const RELOAD_KEY = 'nexora:chunk-reload';
const CHUNK_ERROR = /dynamically imported module|ChunkLoadError|Importing a module script failed/i;

function reloadOnce(): void {
  if (sessionStorage.getItem(RELOAD_KEY) === '1') return;
  sessionStorage.setItem(RELOAD_KEY, '1');
  location.reload();
}

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason as { message?: string } | string | undefined;
  const message = typeof reason === 'string' ? reason : reason?.message ?? '';
  if (CHUNK_ERROR.test(message)) reloadOnce();
});

window.addEventListener('error', (event) => {
  if (CHUNK_ERROR.test(event.message)) reloadOnce();
});

window.addEventListener('load', () => sessionStorage.removeItem(RELOAD_KEY));

export function clearChunkReloadFlag(): void {
  sessionStorage.removeItem(RELOAD_KEY);
}
