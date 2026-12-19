import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TourMemory } from '../../src/app/infrastructure/storage/TourMemory.js';
import { TOUR_STEPS } from '../../src/app/config/tour.js';

const fakeCookies = () => {
  let jar = '';
  return { get: () => jar, set: (v) => (jar = v.split(';')[0]) };
};
const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('o tutorial começa como não visto e fica salvo depois de fechado', () => {
  const cookies = fakeCookies();
  const storage = fakeStorage();
  const memory = new TourMemory({ cookies, storage });
  assert.equal(memory.seen(), false);
  memory.markSeen();
  assert.equal(memory.seen(), true);
  assert.equal(cookies.get(), 'revelio_tutorial=1');
  assert.equal(new TourMemory({ cookies, storage: null }).seen(), true, 'basta o cookie');
  assert.equal(new TourMemory({ cookies: null, storage }).seen(), true, 'basta o armazenamento local');
});

test('uma versão nova do tutorial volta a aparecer', () => {
  const cookies = fakeCookies();
  new TourMemory({ cookies, storage: null }).markSeen();
  assert.equal(new TourMemory({ cookies, storage: null, version: '2' }).seen(), false);
});

test('sem cookies nem armazenamento, nada quebra', () => {
  const broken = { get() { throw new Error('bloqueado'); }, set() { throw new Error('bloqueado'); } };
  const memory = new TourMemory({ cookies: { get: () => '', set: broken.set }, storage: { getItem: broken.get, setItem: broken.set } });
  assert.doesNotThrow(() => memory.markSeen());
  assert.equal(memory.seen(), false);
});

test('os passos têm título e texto, e o primeiro é a boas-vindas sem alvo', () => {
  assert.equal(TOUR_STEPS[0].target, undefined);
  for (const s of TOUR_STEPS) assert.ok(s.title && s.text.length > 20);
});
