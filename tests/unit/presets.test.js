import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../../src/app/config/presets.js';
import { createDefaultRegistry } from '../../src/app/domain/filters/index.js';

test('cada receita só cita filtros e ajustes que existem, dentro dos limites', () => {
  const registry = createDefaultRegistry();
  for (const preset of PRESETS) {
    for (const id of preset.filters) assert.ok(registry.has(id), `${preset.id}: filtro ${id}`);
    for (const [id, values] of Object.entries(preset.params || {})) {
      assert.ok(preset.filters.includes(id), `${preset.id}: ajuste de ${id}, que não está na receita`);
      const params = registry.get(id).params;
      for (const [key, value] of Object.entries(values)) {
        const p = params.find((x) => x.id === key);
        assert.ok(p, `${preset.id}: ajuste ${id}.${key}`);
        if (p.min !== undefined) assert.ok(value >= p.min && value <= p.max, `${preset.id}: ${id}.${key} fora dos limites`);
      }
    }
  }
});

test('microfilme usa o método da 1.5; carta separa as faces e usa o preto e branco padrão', () => {
  const micro = PRESETS.find((p) => p.id === 'microfilme');
  assert.deepEqual(micro.filters, ['verso']);
  assert.equal(micro.params.verso.mode, 'destacar');
  const carta = PRESETS.find((p) => p.id === 'carta');
  assert.deepEqual(carta.filters, ['verso', 'fundo', 'pb']);
  assert.deepEqual(carta.params, { verso: { mode: 'separar' } });
  assert.equal(PRESETS.find((p) => p.id === 'batismo'), undefined);
});
