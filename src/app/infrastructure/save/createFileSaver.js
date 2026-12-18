import { NeutralinoFileSaver } from './NeutralinoFileSaver.js';
import { ClaudeFileSaver } from './ClaudeFileSaver.js';
import { FileSystemAccessSaver } from './FileSystemAccessSaver.js';
import { BrowserFileSaver } from './BrowserFileSaver.js';

/**
 * Fábrica: escolhe o melhor salvador disponível, em ordem de preferência.
 * @returns {Promise<import('./FileSaver.js').FileSaver>}
 */
export async function createFileSaver() {
  if (NeutralinoFileSaver.isAvailable()) return new NeutralinoFileSaver();
  const claude = await ClaudeFileSaver.create();
  if (claude) return claude;
  if (FileSystemAccessSaver.isAvailable()) return new FileSystemAccessSaver();
  return new BrowserFileSaver();
}
