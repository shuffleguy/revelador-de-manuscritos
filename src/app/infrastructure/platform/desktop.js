/**
 * Integração com o aplicativo de computador (Neutralino), quando presente.
 * Fora dele (navegador, Claude), não faz nada.
 */
export function initDesktopPlatform() {
  const N = globalThis.Neutralino;
  if (!N || !globalThis.NL_PORT) return { isDesktop: false };
  try {
    N.init();
  } catch {
    /* já iniciado */
  }
  return { isDesktop: true };
}
