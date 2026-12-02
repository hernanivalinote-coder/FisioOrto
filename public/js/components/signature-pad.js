/**
 * Componente de Assinatura Digital (desenho no canvas com mouse/toque ou upload de imagem
 * com remoção automática de fundo branco) e prévia do Carimbo Profissional.
 */
import { escapeHtml } from '../clinical-text.js';

/**
 * Converte um File de imagem (PNG/JPG) em Data URL PNG compacto com remoção opcional
 * de fundo branco/claro para impressão limpa em folha A4.
 */
export function processUploadedInkImage(file, { maxWidth = 480, maxHeight = 160, removeWhiteBg = true } = {}) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo inválido. Envie uma imagem PNG ou JPG.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        if (removeWhiteBg) {
          const imageData = ctx.getImageData(0, 0, w, h);
          const d = imageData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];
            const a = d[i + 3];
            if (a === 0) continue;
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            if (lum > 232) {
              d[i + 3] = 0;
            } else if (lum > 195) {
              d[i + 3] = Math.round(a * ((232 - lum) / 37));
            }
          }
          ctx.putImageData(imageData, 0, 0);
        }

        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function renderDigitalStampPreviewHtml({ name, specialtyTitle, crefito, stampDataUrl }) {
  if (stampDataUrl) {
    return `
      <div class="stamp-preview-img-wrap">
        <img src="${escapeHtml(stampDataUrl)}" alt="Carimbo profissional" class="stamp-preview-img" />
      </div>
    `;
  }
  return `
    <div class="digital-stamp">
      <div class="digital-stamp__inner">
        <div class="digital-stamp__name">${escapeHtml(name || 'Fisioterapeuta')}</div>
        <div class="digital-stamp__title">${escapeHtml(specialtyTitle || 'Fisioterapeuta')}</div>
        <div class="digital-stamp__crefito">${escapeHtml(crefito || 'CREFITO')}</div>
      </div>
    </div>
  `;
}

export function initSignaturePadCanvas(canvas, { onChange } = {}) {
  if (!canvas) return { clear: () => {}, isEmpty: () => true, toDataUrl: () => '' };

  const ctx = canvas.getContext('2d');
  let drawing = false;
  let hasStroke = false;
  let lastX = 0;
  let lastY = 0;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#1e3a5f';

  const getPoint = (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    const pt = getPoint(e);
    drawing = true;
    lastX = pt.x;
    lastY = pt.y;
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(lastX + 0.1, lastY + 0.1);
    ctx.stroke();
    hasStroke = true;
  };

  const onPointerMove = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastX = pt.x;
    lastY = pt.y;
  };

  const onPointerUp = (e) => {
    if (!drawing) return;
    e.preventDefault();
    drawing = false;
    if (typeof onChange === 'function' && hasStroke) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  return {
    clear() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      hasStroke = false;
    },
    isEmpty() {
      return !hasStroke;
    },
    toDataUrl() {
      return hasStroke ? canvas.toDataURL('image/png') : '';
    },
  };
}
