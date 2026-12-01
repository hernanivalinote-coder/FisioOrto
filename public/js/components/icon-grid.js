/**
 * Componente reutilizável de grade de ícones clicáveis (seleção múltipla ou única).
 */
import { renderIcon } from '../icons-catalog.js';
import { escapeHtml } from '../clinical-text.js';

export function renderIconGrid({
  groupId,
  items = [],
  selected = [],
  single = false,
  compact = false,
}) {
  const selectedSet = new Set(Array.isArray(selected) ? selected : selected ? [selected] : []);
  const gridClass = compact ? 'icon-grid icon-grid--compact' : 'icon-grid';

  return `
    <div class="${gridClass}" data-icon-group="${escapeHtml(groupId)}" data-single="${single ? 'true' : 'false'}" role="group">
      ${items
        .map((item) => {
          const isSelected = selectedSet.has(item.id);
          return `
            <button
              type="button"
              class="icon-tile ${isSelected ? 'is-selected' : ''}"
              data-group="${escapeHtml(groupId)}"
              data-value="${escapeHtml(item.id)}"
              aria-pressed="${isSelected ? 'true' : 'false'}"
            >
              <span class="icon-tile__check" aria-hidden="true">${renderIcon('check', 13)}</span>
              <span class="icon-tile__glyph">${renderIcon(item.icon, 22)}</span>
              <span class="icon-tile__label">${escapeHtml(item.label)}</span>
            </button>
          `;
        })
        .join('')}
    </div>
  `;
}

export function bindIconGrids(container, stateMap, onChange) {
  container.querySelectorAll('.icon-tile').forEach((btn) => {
    btn.addEventListener('click', () => {
      const group = btn.dataset.group;
      const value = btn.dataset.value;
      const groupEl = btn.closest('[data-icon-group]');
      const isSingle = groupEl?.dataset.single === 'true';

      if (isSingle) {
        const current = stateMap[group];
        stateMap[group] = current === value ? '' : value;
        groupEl.querySelectorAll('.icon-tile').forEach((sib) => {
          const active = sib.dataset.value === stateMap[group];
          sib.classList.toggle('is-selected', active);
          sib.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      } else {
        const current = Array.isArray(stateMap[group]) ? stateMap[group] : [];
        const exists = current.includes(value);
        stateMap[group] = exists
          ? current.filter((v) => v !== value)
          : [...current, value];
        const active = !exists;
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }

      if (typeof onChange === 'function') onChange(group, stateMap[group]);
    });
  });
}
