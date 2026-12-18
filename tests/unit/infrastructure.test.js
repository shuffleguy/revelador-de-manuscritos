import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TranscriptionRepository } from '../../src/app/infrastructure/storage/TranscriptionRepository.js';
import { Store } from '../../src/app/core/Store.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('TranscriptionRepository grava e lê por nome de arquivo', () => {
  const repo = new TranscriptionRepository(memoryStorage(), 'x:');
  repo.save('livro.jpg', { source: 'Livro 3', text: 'linha', lineAnchors: [10] });
  assert.deepEqual(repo.load('livro.jpg'), { source: 'Livro 3', text: 'linha', lineAnchors: [10] });
  assert.deepEqual(repo.load('outro.jpg'), { source: '', text: '', lineAnchors: [] });
});

test('TranscriptionRepository lê o formato antigo e funciona sem armazenamento', () => {
  const storage = memoryStorage();
  storage.setItem('revelador:a.jpg', JSON.stringify({ f: 'F', t: 'T', ly: [1] }));
  assert.deepEqual(new TranscriptionRepository(storage).load('a.jpg'), { source: 'F', text: 'T', lineAnchors: [1] });
  const none = new TranscriptionRepository(null);
  assert.equal(none.save('a', { source: '', text: '', lineAnchors: [] }), false);
});

test('Store mescla objetos, congela o estado e avisa só quando o valor escolhido muda', () => {
  const store = new Store({ a: { x: 1, y: 2 }, list: [1] });
  const seen = [];
  store.select((s) => s.a.x, (v) => seen.push(v), { immediate: false });
  store.setState({ a: { y: 3 } });
  store.setState({ a: { x: 5 } });
  assert.deepEqual(store.getState().a, { x: 5, y: 3 });
  assert.deepEqual(seen, [5]);
  assert.ok(Object.isFrozen(store.getState().a));
  store.replace('a', { z: 1 });
  assert.deepEqual(store.getState().a, { z: 1 });
});
