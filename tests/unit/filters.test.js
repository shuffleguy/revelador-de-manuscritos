import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultRegistry, FilterPipeline, FilterSelection } from '../../src/app/domain/filters/index.js';
import { Raster } from '../../src/app/domain/imaging/Raster.js';
import { levels } from '../../src/app/domain/imaging/histogram.js';
import { filled } from './helpers.js';

const registry = createDefaultRegistry();

test('cada filtro tem id único, rótulo, descrição e parâmetros válidos', () => {
  const ids = registry.all().map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const f of registry.all()) {
    assert.ok(f.label && f.description, f.id);
    for (const p of f.params) {
      if (p.type === 'range') assert.ok(p.min <= p.default && p.default <= p.max, `${f.id}.${p.id}`);
      else assert.ok(p.options.some((o) => o.value === p.default), `${f.id}.${p.id}`);
    }
  }
});

test('o pipeline converte para cinza e pula filtros de cor em imagem cinza', () => {
  const w = 40;
  const h = 30;
  const rgb = Raster.fromRGB(w, h, filled(w, h, 200), filled(w, h, 150), filled(w, h, 100));
  const pipeline = new FilterPipeline(registry);
  const gray = pipeline.run(rgb, ['negativo', 'niveis'], {}, { backings: [] }).raster;
  assert.equal(gray.isColor, false);
  const skipped = pipeline.run(Raster.fromGray(w, h, filled(w, h, 128)), ['corfalsa'], {}, { backings: [] }).raster;
  assert.equal(skipped.isColor, false);
});

test('o filtro de verso sem página anterior avisa e não altera a imagem', () => {
  const img = Raster.fromGray(10, 10, filled(10, 10, 90));
  const { raster, diagnostics } = new FilterPipeline(registry).run(img, ['verso'], {}, { backings: [] });
  assert.equal(raster.gray[0], 90);
  assert.equal(diagnostics.needsVerso, true);
});

test('ligar a cor falsa desliga os filtros de cinza, mas mantém o remover fundo', () => {
  const s = new FilterSelection(registry, ['fundo', 'borrao', 'niveis']).toggle('corfalsa');
  assert.deepEqual(s.toArray().sort(), ['corfalsa', 'fundo']);
  const back = s.toggle('niveis');
  assert.deepEqual(back.toArray().sort(), ['fundo', 'niveis']);
});

test('níveis: abaixo do preto vira 0, acima do branco vira 255', () => {
  const out = levels(Float32Array.from([10, 60, 215, 250]), 60, 215, 1);
  assert.deepEqual([...out].map(Math.round), [0, 0, 255, 255]);
});
