/**
 * Componente interativo da Escala Visual Analógica de Dor (EVA 0 a 10).
 */
import { renderIcon } from '../icons-catalog.js';
import { escapeHtml, getEvaDescriptor } from '../clinical-text.js';

function evaToneClass(n) {
  if (n === 0) return 'eva-btn--none';
  if (n <= 3) return 'eva-btn--mild';
  if (n <= 6) return 'eva-btn--moderate';
  return 'eva-btn--severe';
}

function evaFaceIcon(n) {
  if (n === null || n === undefined) return 'meh';
  if (n <= 2) return 'smile';
  if (n <= 5) return 'meh';
  return 'frown';
}

export function renderEvaScale({ id = 'eva', value = null, label = 'Escala de Dor (EVA 0 a 10)' }) {
  const numVal = value !== null && value !== undefined ? Number(value) : null;
  const desc = getEvaDescriptor(numVal);

  return `
    <div class="eva-widget" data-eva-id="${escapeHtml(id)}">
      <div class="eva-widget__header">
        <span class="eva-widget__title">${escapeHtml(label)}</span>
        <span class="eva-badge" data-eva-badge style="color: ${desc.color}">
          ${renderIcon(evaFaceIcon(numVal), 16)}
          <strong>${numVal !== null ? `${numVal}/10` : '—'}</strong>
          <span>${escapeHtml(desc.label)}</span>
        </span>
      </div>
      <div class="eva-scale" role="radiogroup" aria-label="${escapeHtml(label)}">
        ${Array.from({ length: 11 }, (_, n) => {
          const isSelected = numVal === n;
          return `
            <button
              type="button"
              class="eva-btn ${evaToneClass(n)} ${isSelected ? 'is-selected' : ''}"
              data-eva-value="${n}"
              aria-pressed="${isSelected ? 'true' : 'false'}"
            >
              ${n}
            </button>
          `;
        }).join('')}
      </div>
      <div class="eva-scale__legend">
        <span>0 · Sem dor</span>
        <span>1–3 · Leve</span>
        <span>4–6 · Moderada</span>
        <span>7–10 · Intensa</span>
      </div>
    </div>
  `;
}

export function bindEvaScale(container, id, onSelect) {
  const root = container.querySelector(`[data-eva-id="${id}"]`);
  if (!root) return;

  root.querySelectorAll('.eva-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = Number(btn.dataset.evaValue);
      root.querySelectorAll('.eva-btn').forEach((sib) => {
        const active = Number(sib.dataset.evaValue) === value;
        sib.classList.toggle('is-selected', active);
        sib.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      const desc = getEvaDescriptor(value);
      const badge = root.querySelector('[data-eva-badge]');
      if (badge) {
        badge.style.color = desc.color;
        badge.innerHTML = `
          ${renderIcon(evaFaceIcon(value), 16)}
          <strong>${value}/10</strong>
          <span>${escapeHtml(desc.label)}</span>
        `;
      }
      if (typeof onSelect === 'function') onSelect(value);
    });
  });
}
