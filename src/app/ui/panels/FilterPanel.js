import { PRESETS } from '../../config/presets.js';
import { SETTINGS } from '../../config/settings.js';
import { byId, h, rangeField } from '../dom.js';
import { effectiveLayout } from '../../state.js';

/**
 * Lista de filtros gerada a partir do registro: cada filtro novo aparece
 * aqui sem mudar esta classe.
 */
export class FilterPanel {
  constructor(store, controller, registry) {
    this.store = store;
    this.controller = controller;
    this.registry = registry;
    this.renderPresets();
    this.rows = this.registry.all().map((f) => this.renderFilter(f));
    byId('filter-list').append(...this.rows.map((r) => r.row));
    this.renderResolution();
    // Quando um ajuste move outro (ex.: preto empurra o branco), o controle acompanha.
    store.select((s) => s.params, (params) => this.syncSliders(params));
    store.select(
      (s) => ({ f: s.filters, c: s.document.isColor, d: s.diagnostics, l: s.layout }),
      () => this.update(),
    );
  }

  renderPresets() {
    const box = byId('presets');
    for (const p of PRESETS) {
      const b = h('button', { className: 'chip', dataset: { preset: p.id }, onclick: () => this.controller.applyPreset(p.id) }, p.label);
      b.dataset.colorOnly = String(Boolean(p.colorOnly));
      box.append(b);
    }
  }

  renderFilter(filter) {
    const toggle = h('button', { className: 'switch', 'aria-pressed': 'false', onclick: () => this.controller.toggleFilter(filter.id) }, filter.label);
    toggle.title = filter.description;
    const params = h('div', { className: 'params' });
    for (const p of filter.params) params.append(this.renderParam(filter, p));
    const info = h('p', { className: 'info' });
    params.append(info);
    const row = h('div', { className: 'filter' }, toggle, params);
    return { filter, row, toggle, info };
  }

  renderParam(filter, p) {
    const current = this.store.getState().params[filter.id][p.id];
    if (p.type === 'select') {
      const select = h(
        'select',
        { id: `p-${filter.id}-${p.id}`, onchange: (e) => this.controller.setParam(filter.id, p.id, e.target.value) },
        ...p.options.map((o) => h('option', { value: o.value, selected: o.value === current }, o.label)),
      );
      return h('div', { className: 'field wide' }, h('label', { for: select.id }, p.label), select);
    }
    const field = rangeField({
      id: `p-${filter.id}-${p.id}`,
      label: p.label,
      min: p.min,
      max: p.max,
      step: p.step,
      value: current,
      wide: filter.params.length === 1 || p.id === 'gamma',
      onInput: (v) => this.controller.setParam(filter.id, p.id, v),
    });
    (this.sliders ??= []).push({ filterId: filter.id, paramId: p.id, ...field });
    return field.field;
  }

  syncSliders(params) {
    for (const { filterId, paramId, input, output } of this.sliders || []) {
      const v = params[filterId]?.[paramId];
      if (v === undefined || Number(input.value) === Number(v)) continue;
      input.value = String(v);
      output.textContent = String(v);
    }
  }

  renderResolution() {
    const select = byId('resolution');
    for (const r of SETTINGS.resolutions) select.append(h('option', { value: r.value, selected: r.value === SETTINGS.defaultResolution }, r.label));
    select.addEventListener('change', () => this.controller.run(() => this.controller.setResolution(Number(select.value))));
  }

  update() {
    const state = this.store.getState();
    const { filters, document: doc, diagnostics } = state;
    const single = effectiveLayout(state) === 'single';
    for (const { filter, row, toggle, info } of this.rows) {
      const on = filters.includes(filter.id);
      row.hidden = filter.colorOnly && !doc.isColor;
      row.classList.toggle('on', on);
      toggle.setAttribute('aria-pressed', String(on));
      info.textContent = filter.id === 'verso' && diagnostics.backing ? describeBackings(diagnostics.backing, single) : '';
    }
    for (const b of byId('presets').children) b.hidden = b.dataset.colorOnly === 'true' && !doc.isColor;
  }
}

const SIDE_NAMES = { previous: 'Anterior', next: 'Seguinte' };

/** Resumo do alinhamento de cada vizinha, para a linha de informação do filtro. */
export function describeBackings(backing, single = false) {
  return Object.entries(backing)
    .map(([side, t]) => `${single ? 'Outra face' : SIDE_NAMES[side]}: ${describeTransform(t)}`)
    .join(' · ');
}

export function describeTransform({ mode, scale, angle, score }) {
  const base = `escala ${scale.toFixed(3)}, giro ${angle.toFixed(1)}°`;
  return mode === 'auto' ? `${base}, correlação ${score.toFixed(2)}` : `manual, ${base}`;
}
