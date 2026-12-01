/**
 * Mapa Corporal SVG interativo (Vista Anterior e Posterior) sincronizado com chips clicáveis.
 */
import { BODY_REGIONS } from '../icons-catalog.js';
import { escapeHtml } from '../clinical-text.js';

const FRONT_HOTSPOTS = [
  { id: 'cervical', cx: 80, cy: 52, r: 10, title: 'Cervical' },
  { id: 'ombro_d', cx: 48, cy: 72, r: 12, title: 'Ombro Direito' },
  { id: 'ombro_e', cx: 112, cy: 72, r: 12, title: 'Ombro Esquerdo' },
  { id: 'cotovelo_d', cx: 36, cy: 112, r: 10, title: 'Cotovelo Direito' },
  { id: 'cotovelo_e', cx: 124, cy: 112, r: 10, title: 'Cotovelo Esquerdo' },
  { id: 'punho_d', cx: 28, cy: 150, r: 10, title: 'Punho/Mão Direita' },
  { id: 'punho_e', cx: 132, cy: 150, r: 10, title: 'Punho/Mão Esquerda' },
  { id: 'quadril_d', cx: 63, cy: 150, r: 12, title: 'Quadril Direito' },
  { id: 'quadril_e', cx: 97, cy: 150, r: 12, title: 'Quadril Esquerdo' },
  { id: 'joelho_d', cx: 64, cy: 205, r: 12, title: 'Joelho Direito' },
  { id: 'joelho_e', cx: 96, cy: 205, r: 12, title: 'Joelho Esquerdo' },
  { id: 'tornozelo_d', cx: 64, cy: 262, r: 11, title: 'Tornozelo/Pé Direito' },
  { id: 'tornozelo_e', cx: 96, cy: 262, r: 11, title: 'Tornozelo/Pé Esquerdo' },
];

const BACK_HOTSPOTS = [
  { id: 'cervical', cx: 80, cy: 52, r: 10, title: 'Cervical' },
  { id: 'toracica', cx: 80, cy: 90, r: 13, title: 'Coluna Torácica' },
  { id: 'lombar', cx: 80, cy: 128, r: 14, title: 'Coluna Lombar' },
  { id: 'ombro_e', cx: 48, cy: 72, r: 11, title: 'Ombro Esquerdo' },
  { id: 'ombro_d', cx: 112, cy: 72, r: 11, title: 'Ombro Direito' },
  { id: 'quadril_e', cx: 63, cy: 154, r: 11, title: 'Quadril Esquerdo' },
  { id: 'quadril_d', cx: 97, cy: 154, r: 11, title: 'Quadril Direito' },
  { id: 'joelho_e', cx: 64, cy: 205, r: 11, title: 'Joelho Esquerdo' },
  { id: 'joelho_d', cx: 96, cy: 205, r: 11, title: 'Joelho Direito' },
  { id: 'tornozelo_e', cx: 64, cy: 262, r: 10, title: 'Tornozelo/Pé Esquerdo' },
  { id: 'tornozelo_d', cx: 96, cy: 262, r: 10, title: 'Tornozelo/Pé Direito' },
];

function renderSilhouette(viewLabel, sideNote, hotspots, selectedSet) {
  return `
    <div class="body-figure">
      <div class="body-figure__title">${viewLabel}</div>
      <svg viewBox="0 0 160 290" class="body-svg" role="img" aria-label="Mapa corporal — ${viewLabel}">
        <!-- Silhueta anatômica limpa -->
        <g class="body-silhouette">
          <circle cx="80" cy="26" r="16" />
          <rect x="72" y="42" width="16" height="16" rx="6" />
          <path d="M52 60 C52 56 108 56 108 60 L114 78 L104 148 L56 148 L46 78 Z" />
          <!-- Braços -->
          <path d="M50 64 L36 112 L25 152 C24 157 32 159 35 153 L47 115 L56 80 Z" />
          <path d="M110 64 L124 112 L135 152 C136 157 128 159 125 153 L113 115 L104 80 Z" />
          <!-- Pernas -->
          <path d="M56 146 L78 146 L75 206 L72 268 C72 274 58 274 58 268 L55 206 Z" />
          <path d="M82 146 L104 146 L105 206 L102 268 C102 274 88 274 88 268 L85 206 Z" />
        </g>
        <!-- Pontos clicáveis -->
        ${hotspots
          .map((h) => {
            const active = selectedSet.has(h.id);
            return `
              <g class="body-hotspot ${active ? 'is-selected' : ''}" data-region="${h.id}" tabindex="0" role="button" aria-label="${h.title}" aria-pressed="${active ? 'true' : 'false'}">
                <circle class="body-hotspot__ring" cx="${h.cx}" cy="${h.cy}" r="${h.r + 3}" />
                <circle class="body-hotspot__dot" cx="${h.cx}" cy="${h.cy}" r="${h.r - 3}" />
                <title>${h.title}</title>
              </g>
            `;
          })
          .join('')}
      </svg>
      <div class="body-figure__sides">${sideNote}</div>
    </div>
  `;
}

export function renderBodyMap(selectedRegions = []) {
  const selectedSet = new Set(selectedRegions || []);
  return `
    <div class="body-map-wrapper" data-body-map>
      <div class="body-map-figures">
        ${renderSilhouette('Frente', '<span>Dir.</span><span>Esq.</span>', FRONT_HOTSPOTS, selectedSet)}
        ${renderSilhouette('Costas', '<span>Esq.</span><span>Dir.</span>', BACK_HOTSPOTS, selectedSet)}
      </div>
      <div class="body-map-chips">
        <div class="body-map-chips__hint">Clique diretamente no corpo ou selecione as regiões:</div>
        <div class="region-chips">
          ${BODY_REGIONS.map((region) => {
            const active = selectedSet.has(region.id);
            return `
              <button
                type="button"
                class="region-chip ${active ? 'is-selected' : ''}"
                data-region="${escapeHtml(region.id)}"
                aria-pressed="${active ? 'true' : 'false'}"
              >
                ${escapeHtml(region.short)}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

export function bindBodyMap(container, selectedRef, onChange) {
  const root = container.querySelector('[data-body-map]');
  if (!root) return;

  const toggleRegion = (regionId) => {
    const exists = selectedRef.includes(regionId);
    if (exists) {
      const idx = selectedRef.indexOf(regionId);
      if (idx !== -1) selectedRef.splice(idx, 1);
    } else {
      selectedRef.push(regionId);
    }

    const active = selectedRef.includes(regionId);
    root.querySelectorAll(`[data-region="${regionId}"]`).forEach((el) => {
      el.classList.toggle('is-selected', active);
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (typeof onChange === 'function') onChange([...selectedRef]);
  };

  root.querySelectorAll('[data-region]').forEach((el) => {
    el.addEventListener('click', () => toggleRegion(el.dataset.region));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleRegion(el.dataset.region);
      }
    });
  });
}
