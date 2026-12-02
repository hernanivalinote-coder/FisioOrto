/**
 * FisioOrto — Controlador principal da plataforma web de Fisioterapia Ortopédica (ACB).
 */
import { INITIAL_ADMIN_EMAIL, PATIENTS_SHEET_CONFIG } from './firebase-config.js';
import { BODY_REGIONS, CATALOG, mapIdsToLabels, renderIcon } from './icons-catalog.js';
import {
  computeAge,
  computePatientProgress,
  escapeHtml,
  formatCartaoSus,
  formatCpf,
  formatDateBr,
  generateAssessmentText,
  generateDischargeText,
  generateEvolutionText,
  getEvaDescriptor,
  isValidEmail,
  normalizeEmail,
  todayIsoDate,
} from './clinical-text.js';
import { createDataService } from './data-service.js';
import { bindIconGrids, renderIconGrid } from './components/icon-grid.js';
import { bindEvaScale, renderEvaScale } from './components/eva-scale.js';
import { bindBodyMap, renderBodyMap } from './components/body-map.js';
import {
  buildAssessmentPrintHtml,
  buildDischargePrintHtml,
  buildEvolutionPrintHtml,
  triggerPrintDocument,
} from './components/print-builder.js';
import {
  initSignaturePadCanvas,
  processUploadedInkImage,
  renderDigitalStampPreviewHtml,
} from './components/signature-pad.js';

const service = createDataService();

const state = {
  authStatus: 'loading', // loading | signed_out | unauthorized | authorized | error
  authError: null,
  user: null,
  profile: null,
  view: 'patients', // patients | patient-detail | profile | team
  patientFilter: 'em_acompanhamento', // em_acompanhamento | alta | todos
  searchQuery: '',
  patients: [],
  activePatientId: null,
  activeTab: 'assessment', // assessment | evolutions | discharge
  evolutions: [],
  teamUsers: [],
  showNewEvoForm: true,
};

const appShell = document.getElementById('app-shell');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

function showToast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'toast--error' : ''}`;
  el.innerHTML = `${renderIcon(type === 'error' ? 'alertTriangle' : 'checkCircle', 17)}<span>${escapeHtml(message)}</span>`;
  toastRoot.appendChild(el);
  window.setTimeout(() => el.remove(), 3400);
}

function isAdmin() {
  return state.profile?.role === 'admin';
}

function getActivePatient() {
  return state.patients.find((p) => p.id === state.activePatientId) || null;
}

function renderGoogleLogo() {
  return `
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"/>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"/>
      <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1z"/>
      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"/>
    </svg>
  `;
}

/* ==========================================================================
   Renderização de Telas de Autenticação
   ========================================================================== */

function renderLoadingScreen() {
  appShell.innerHTML = `
    <main class="auth-screen">
      <div class="auth-card">
        <div class="auth-card__logo">${renderIcon('bone', 28)}</div>
        <h1>FisioOrto</h1>
        <p class="auth-card__desc">Carregando plataforma de Ortopedia...</p>
      </div>
    </main>
  `;
}

function renderSignedOutScreen() {
  const isDemo = service.mode === 'demo';
  appShell.innerHTML = `
    ${
      isDemo
        ? `<div class="demo-banner">${renderIcon('info', 16)}<span><strong>Modo Demonstração:</strong> conecte seu Firebase em <code>public/js/firebase-config.js</code> para usar login Google real.</span></div>`
        : ''
    }
    <main class="auth-screen">
      <div class="auth-card">
        <div class="auth-card__logo">${renderIcon('bone', 28)}</div>
        <h1>FisioOrto</h1>
        <p class="auth-card__desc">
          Avaliação, evolução e alta em <strong>Ortopedia</strong> por ícones clicáveis — com fichas oficiais A4 da <strong>ACB</strong>.
        </p>

        <div class="auth-highlights">
          <div class="auth-highlight">
            ${renderIcon('clipboardCheck', 22)}
            <span>Avaliação Ortopédica</span>
          </div>
          <div class="auth-highlight">
            ${renderIcon('activity', 22)}
            <span>Evolução em Cliques</span>
          </div>
          <div class="auth-highlight">
            ${renderIcon('printer', 22)}
            <span>Fichas ACB (A4)</span>
          </div>
        </div>

        <button type="button" id="btn-google-login" class="auth-google-btn">
          ${renderGoogleLogo()}
          <span>${isDemo ? 'Entrar no Modo Demonstração' : 'Entrar com Google (Gmail)'}</span>
        </button>

        <p class="auth-footnote">
          Acesso exclusivo para fisioterapeutas com Gmail autorizado pelo administrador.
        </p>
      </div>
    </main>
  `;

  document.getElementById('btn-google-login')?.addEventListener('click', async () => {
    try {
      await service.signInWithGoogle();
    } catch (err) {
      showToast(err?.message || 'Não foi possível entrar com o Google.', 'error');
    }
  });
}

function renderUnauthorizedScreen() {
  appShell.innerHTML = `
    <main class="auth-screen">
      <div class="auth-card">
        <div class="auth-card__logo" style="background: var(--warning);">${renderIcon('shield', 28)}</div>
        <h1>Acesso ainda não liberado</h1>
        <p class="auth-card__desc">
          Sua conta Google ainda não está na lista de profissionais autorizados desta plataforma.
        </p>
        <div class="pending-email-box">${escapeHtml(state.user?.email || '')}</div>
        <p class="auth-footnote" style="margin-top:0; margin-bottom:20px;">
          Solicite ao administrador (<strong>${escapeHtml(INITIAL_ADMIN_EMAIL)}</strong>) a liberação deste Gmail na aba <strong>Equipe</strong>.
        </p>
        <button type="button" id="btn-logout-pending" class="btn btn--secondary" style="width:100%">
          ${renderIcon('logOut', 18)}
          <span>Sair e trocar de conta</span>
        </button>
      </div>
    </main>
  `;
  document.getElementById('btn-logout-pending')?.addEventListener('click', () => service.signOut());
}

function renderAuthErrorScreen() {
  appShell.innerHTML = `
    <main class="auth-screen">
      <div class="auth-card">
        <div class="auth-card__logo" style="background: var(--danger);">${renderIcon('alertTriangle', 28)}</div>
        <h1>Erro de conexão com o Firebase</h1>
        <p class="auth-card__desc">
          Verifique se o Cloud Firestore foi criado e se as regras de <code>firestore.rules</code> foram publicadas no Console do Firebase.
        </p>
        <button type="button" id="btn-retry-logout" class="btn btn--secondary" style="width:100%">
          ${renderIcon('logOut', 18)}
          <span>Sair</span>
        </button>
      </div>
    </main>
  `;
  document.getElementById('btn-retry-logout')?.addEventListener('click', () => service.signOut());
}

/* ==========================================================================
   Shell Principal (Header + Navegação + Conteúdo)
   ========================================================================== */

function renderAppFrame(contentHtml) {
  const isDemo = service.mode === 'demo';
  const admin = isAdmin();
  const isPatientsActive = state.view === 'patients' || state.view === 'patient-detail';

  appShell.innerHTML = `
    ${
      isDemo
        ? `<div class="demo-banner">${renderIcon('info', 15)}<span><strong>Modo Demonstração Local</strong> — dados salvos apenas neste navegador. Para ativar na nuvem grátis, preencha <code>public/js/firebase-config.js</code>.</span></div>`
        : ''
    }
    <header class="topbar">
      <div class="topbar__inner">
        <button type="button" class="brand" id="nav-brand">
          <span class="brand__mark">${renderIcon('bone', 20)}</span>
          <span class="brand__text">
            <span class="brand__name">FisioOrto</span>
            <span class="brand__sub">Ortopedia · Fichas ACB</span>
          </span>
        </button>

        <nav class="topbar__nav" aria-label="Navegação principal">
          <button type="button" class="nav-pill ${isPatientsActive ? 'is-active' : ''}" data-nav="patients">
            ${renderIcon('users', 17)}
            <span>Meus Pacientes</span>
          </button>
          <button type="button" class="nav-pill ${state.view === 'profile' ? 'is-active' : ''}" data-nav="profile">
            ${renderIcon('user', 17)}
            <span>Meu Perfil</span>
          </button>
          ${
            admin
              ? `<button type="button" class="nav-pill ${state.view === 'team' ? 'is-active' : ''}" data-nav="team">
                  ${renderIcon('shieldCheck', 17)}
                  <span>Equipe (Gmail)</span>
                </button>`
              : ''
          }
        </nav>

        <div class="topbar__user">
          <div class="user-chip">
            <strong>${escapeHtml(state.profile?.name || state.user?.displayName || 'Profissional')}</strong>
            <span>${escapeHtml(state.profile?.crefito || state.user?.email || '')}</span>
          </div>
          <button type="button" id="btn-sign-out" class="btn btn--ghost" title="Sair da conta" aria-label="Sair">
            ${renderIcon('logOut', 18)}
          </button>
        </div>
      </div>
    </header>

    <main class="main-container" id="view-root">
      ${contentHtml}
    </main>

    <nav class="bottom-nav" aria-label="Navegação mobile">
      <button type="button" class="bottom-nav__btn ${isPatientsActive ? 'is-active' : ''}" data-nav="patients">
        ${renderIcon('users', 20)}
        <span>Pacientes</span>
      </button>
      <button type="button" class="bottom-nav__btn ${state.view === 'profile' ? 'is-active' : ''}" data-nav="profile">
        ${renderIcon('user', 20)}
        <span>Perfil</span>
      </button>
      ${
        admin
          ? `<button type="button" class="bottom-nav__btn ${state.view === 'team' ? 'is-active' : ''}" data-nav="team">
              ${renderIcon('shieldCheck', 20)}
              <span>Equipe</span>
            </button>`
          : ''
      }
    </nav>
  `;

  document.getElementById('nav-brand')?.addEventListener('click', () => navigateTo('patients'));
  document.getElementById('btn-sign-out')?.addEventListener('click', () => service.signOut());

  appShell.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
  });
}

async function navigateTo(view) {
  state.view = view;
  if (view === 'patients') {
    state.activePatientId = null;
    await refreshPatients();
  } else if (view === 'team' && isAdmin()) {
    await refreshTeam();
  }
  render();
}

async function refreshPatients() {
  try {
    state.patients = await service.listPatients();
  } catch (err) {
    console.error(err);
    showToast('Erro ao carregar pacientes.', 'error');
  }
}

async function refreshTeam() {
  try {
    state.teamUsers = await service.listAuthorizedUsers();
  } catch (err) {
    console.error(err);
    showToast('Erro ao carregar lista de profissionais.', 'error');
  }
}

/* ==========================================================================
   Tela 1: Lista de Pacientes
   ========================================================================== */

function getFilteredPatients() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.patients.filter((p) => {
    if (state.patientFilter !== 'todos' && p.status !== state.patientFilter) return false;
    if (!q) return true;
    return (
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.diagnosis || '').toLowerCase().includes(q)
    );
  });
}

function renderPatientsView() {
  const activeCount = state.patients.filter((p) => p.status !== 'alta').length;
  const dischargedCount = state.patients.filter((p) => p.status === 'alta').length;
  const filtered = getFilteredPatients();

  const html = `
    <section>
      <div class="page-header">
        <div>
          <h1>Meus Pacientes</h1>
          <div class="page-header__sub">
            ${activeCount} em acompanhamento · ${dischargedCount} com alta concluída
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
          <button type="button" id="btn-import-sheet" class="btn btn--secondary btn--lg">
            ${renderIcon('refresh', 18)}
            <span>Puxar da Planilha ACB</span>
          </button>
          <button type="button" id="btn-new-patient" class="btn btn--primary btn--lg">
            ${renderIcon('plus', 19)}
            <span>Novo Paciente</span>
          </button>
        </div>
      </div>

      <div class="toolbar">
        <div class="search-box">
          ${renderIcon('search', 17)}
          <input
            type="search"
            id="patient-search"
            class="input"
            placeholder="Buscar por nome ou diagnóstico..."
            value="${escapeHtml(state.searchQuery)}"
          />
        </div>
        <div class="segmented" role="tablist">
          <button type="button" class="segmented__btn ${state.patientFilter === 'em_acompanhamento' ? 'is-active' : ''}" data-filter="em_acompanhamento">
            Em acompanhamento (${activeCount})
          </button>
          <button type="button" class="segmented__btn ${state.patientFilter === 'alta' ? 'is-active' : ''}" data-filter="alta">
            Alta (${dischargedCount})
          </button>
          <button type="button" class="segmented__btn ${state.patientFilter === 'todos' ? 'is-active' : ''}" data-filter="todos">
            Todos
          </button>
        </div>
      </div>

      ${
        filtered.length === 0
          ? `
            <div class="empty-state">
              <div class="empty-state__icon">${renderIcon('users', 24)}</div>
              <h3>Nenhum paciente encontrado</h3>
              <p>${
                state.patients.length === 0
                  ? 'Cadastre seu primeiro paciente ou puxe os dados diretamente da planilha da ACB no Google Drive.'
                  : 'Nenhum paciente corresponde ao filtro ou busca selecionada.'
              }</p>
              ${
                state.patients.length === 0
                  ? `<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">
                      <button type="button" id="btn-empty-import-sheet" class="btn btn--secondary">${renderIcon('refresh', 17)}<span>Puxar da Planilha ACB</span></button>
                      <button type="button" id="btn-empty-new-patient" class="btn btn--primary">${renderIcon('plus', 17)}<span>Cadastrar Paciente</span></button>
                    </div>`
                  : ''
              }
            </div>
          `
          : `
            <div class="patient-list">
              ${filtered
                .map((p) => {
                  const statusBadge =
                    p.status === 'alta'
                      ? `<span class="status-badge status-badge--discharged">${renderIcon('award', 13)}Alta concluída</span>`
                      : p.assessment
                      ? `<span class="status-badge status-badge--active">${renderIcon('activity', 13)}Em acompanhamento</span>`
                      : `<span class="status-badge status-badge--pending">${renderIcon('clipboard', 13)}Avaliar</span>`;

                  const evaDesc = getEvaDescriptor(p.lastEva);
                  const age = computeAge(p.birthDate);
                  return `
                    <button type="button" class="patient-card" data-open-patient="${escapeHtml(p.id)}">
                      <div class="patient-card__top">
                        <div>
                          <div class="patient-card__name">${escapeHtml(p.name)}</div>
                          <div class="patient-card__diag">${escapeHtml(p.diagnosis || 'Sem diagnóstico informado')}</div>
                        </div>
                        ${statusBadge}
                      </div>
                      <div class="patient-card__meta">
                        ${age !== null ? `<span>${renderIcon('user', 14)}${age} anos</span>` : ''}
                        <span>${renderIcon('activity', 14)}${p.sessionCount || 0} ${p.sessionCount === 1 ? 'sessão' : 'sessões'}</span>
                        ${
                          p.lastEva !== null && p.lastEva !== undefined
                            ? `<span style="color:${evaDesc.color};font-weight:600;">EVA ${p.lastEva}/10</span>`
                            : ''
                        }
                        <span>${renderIcon('calendar', 14)}${escapeHtml(formatDateBr(p.updatedAt))}</span>
                      </div>
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
      }
    </section>
  `;

  renderAppFrame(html);

  const openModal = () => openPatientModal(null);
  document.getElementById('btn-new-patient')?.addEventListener('click', openModal);
  document.getElementById('btn-empty-new-patient')?.addEventListener('click', openModal);
  document.getElementById('btn-import-sheet')?.addEventListener('click', () => openSheetImportModal());
  document.getElementById('btn-empty-import-sheet')?.addEventListener('click', () => openSheetImportModal());

  const searchInput = document.getElementById('patient-search');
  searchInput?.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderPatientsView();
    const fresh = document.getElementById('patient-search');
    if (fresh) {
      fresh.focus();
      fresh.setSelectionRange(fresh.value.length, fresh.value.length);
    }
  });

  appShell.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.patientFilter = btn.dataset.filter;
      renderPatientsView();
    });
  });

  appShell.querySelectorAll('[data-open-patient]').forEach((card) => {
    card.addEventListener('click', () => openPatientDetail(card.dataset.openPatient));
  });
}

async function openSheetImportModal() {
  const sheetUrl = `https://docs.google.com/spreadsheets/d/${PATIENTS_SHEET_CONFIG.spreadsheetId}/edit`;
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="sheet-modal-backdrop">
      <div class="modal-dialog modal-dialog--wide" role="dialog" aria-modal="true" aria-labelledby="sheet-modal-title">
        <div class="modal-dialog__header">
          <div>
            <h2 id="sheet-modal-title">Puxar Pacientes da Planilha ACB</h2>
            <p style="margin:4px 0 0;font-size:13px;color:var(--text-muted);">
              Fonte: <a href="${sheetUrl}" target="_blank" rel="noopener noreferrer" style="color:var(--primary);font-weight:600;">Pacientes_FisioOrto (Google Sheets)</a>
            </p>
          </div>
          <button type="button" class="btn btn--ghost" id="btn-close-sheet-modal" aria-label="Fechar">
            ${renderIcon('x', 20)}
          </button>
        </div>
        <div id="sheet-modal-body" style="padding:18px 0;text-align:center;color:var(--text-secondary);">
          Conectando à planilha no Google Drive...
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-close-sheet-modal')?.addEventListener('click', closeModal);
  document.getElementById('sheet-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'sheet-modal-backdrop') closeModal();
  });

  const bodyEl = document.getElementById('sheet-modal-body');
  if (!bodyEl) return;

  let rows = [];
  try {
    rows = await service.fetchSheetPatients();
  } catch (err) {
    bodyEl.innerHTML = `
      <div class="empty-state" style="padding:20px;">
        <h3>Não foi possível ler a planilha</h3>
        <p>${escapeHtml(err?.message || 'Erro desconhecido ao acessar o Google Sheets.')}</p>
        <button type="button" id="btn-retry-sheet" class="btn btn--primary">${renderIcon('refresh', 16)}<span>Tentar novamente</span></button>
      </div>
    `;
    document.getElementById('btn-retry-sheet')?.addEventListener('click', () => openSheetImportModal());
    return;
  }

  const existingCpfs = new Set(
    state.patients.map((p) => String(p.cpf || '').replace(/\D/g, '')).filter(Boolean)
  );
  const existingNames = new Set(
    state.patients.map((p) => String(p.name || '').trim().toLowerCase())
  );

  const isAlreadyImported = (row) => {
    const cpfDigits = String(row.cpf || '').replace(/\D/g, '');
    const normName = String(row.name || '').trim().toLowerCase();
    return (cpfDigits && existingCpfs.has(cpfDigits)) || (!cpfDigits && existingNames.has(normName));
  };

  let query = '';
  const selectedIndices = new Set();

  const renderList = () => {
    const q = query.trim().toLowerCase();
    const filtered = rows
      .map((row, idx) => ({ row, idx, exists: isAlreadyImported(row) }))
      .filter(({ row }) => {
        if (!q) return true;
        return (
          row.name.toLowerCase().includes(q) ||
          (row.cpf || '').toLowerCase().includes(q) ||
          (row.diagnosis || '').toLowerCase().includes(q)
        );
      });

    bodyEl.style.textAlign = 'left';
    bodyEl.style.padding = '0';
    bodyEl.innerHTML = `
      <div class="sheet-toolbar">
        <div class="search-box" style="flex:1;">
          ${renderIcon('search', 16)}
          <input type="search" id="sheet-search-input" class="input input--sm" placeholder="Buscar na planilha por nome, CPF ou patologia..." value="${escapeHtml(query)}" />
        </div>
        <button type="button" id="btn-select-visible-new" class="btn btn--secondary btn--sm">
          Selecionar novos visíveis
        </button>
      </div>
      <div class="sheet-meta-bar">
        <span>${rows.length} pacientes na planilha · ${filtered.length} exibidos</span>
        <strong>${selectedIndices.size} selecionado(s)</strong>
      </div>
      <div class="sheet-list">
        ${
          filtered.length === 0
            ? '<p class="print-muted" style="padding:20px;text-align:center;">Nenhum paciente encontrado com esse filtro.</p>'
            : filtered
                .map(({ row, idx, exists }) => {
                  const checked = selectedIndices.has(idx);
                  return `
                    <label class="sheet-row ${exists ? 'is-existing' : ''}">
                      <input type="checkbox" data-sheet-idx="${idx}" ${checked ? 'checked' : ''} ${exists ? 'disabled' : ''} />
                      <div class="sheet-row__info">
                        <div class="sheet-row__name">
                          <span>${escapeHtml(row.name)}</span>
                          ${row.sheetStatus ? `<span class="tag">${escapeHtml(row.sheetStatus)}</span>` : ''}
                          ${row.shift ? `<span class="tag tag--teal">${escapeHtml(row.shift)}</span>` : ''}
                          ${exists ? '<span class="tag">Já cadastrado</span>' : ''}
                        </div>
                        <div class="sheet-row__sub">
                          ${row.cpf ? `<span>CPF: ${escapeHtml(row.cpf)}</span>` : ''}
                          ${row.phone ? `<span>Tel: ${escapeHtml(row.phone)}</span>` : ''}
                          ${row.scheduledSlot ? `<span><strong>Horário:</strong> ${escapeHtml(row.scheduledSlot)}</span>` : ''}
                          ${row.diagnosis ? `<span>${escapeHtml(row.diagnosis)}</span>` : ''}
                        </div>
                      </div>
                    </label>
                  `;
                })
                .join('')
        }
      </div>
      <div class="modal-dialog__footer" style="margin-top:14px;">
        <button type="button" class="btn btn--secondary" id="btn-cancel-sheet">Cancelar</button>
        <button type="button" class="btn btn--primary" id="btn-confirm-import-sheet" ${selectedIndices.size === 0 ? 'disabled' : ''}>
          ${renderIcon('checkCircle', 17)}
          <span>Importar ${selectedIndices.size || ''} selecionado(s)</span>
        </button>
      </div>
    `;

    const searchEl = document.getElementById('sheet-search-input');
    searchEl?.addEventListener('input', (e) => {
      query = e.target.value;
      renderList();
      const next = document.getElementById('sheet-search-input');
      if (next) {
        next.focus();
        next.setSelectionRange(next.value.length, next.value.length);
      }
    });

    document.getElementById('btn-cancel-sheet')?.addEventListener('click', closeModal);

    document.getElementById('btn-select-visible-new')?.addEventListener('click', () => {
      for (const item of filtered) {
        if (!item.exists) selectedIndices.add(item.idx);
      }
      renderList();
    });

    bodyEl.querySelectorAll('[data-sheet-idx]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const idx = Number(chk.dataset.sheetIdx);
        if (e.target.checked) selectedIndices.add(idx);
        else selectedIndices.delete(idx);
        renderList();
      });
    });

    document.getElementById('btn-confirm-import-sheet')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-confirm-import-sheet');
      if (btn) btn.disabled = true;
      try {
        const chosen = [...selectedIndices].map((i) => rows[i]).filter(Boolean);
        const { createdCount, skippedCount } = await service.importPatientsFromSheet(chosen);
        await refreshPatients();
        closeModal();
        showToast(
          skippedCount > 0
            ? `${createdCount} paciente(s) importado(s) (${skippedCount} já cadastrado(s)).`
            : `${createdCount} paciente(s) importado(s) da Planilha ACB!`
        );
        render();
      } catch (err) {
        showToast(err?.message || 'Erro ao importar pacientes.', 'error');
        if (btn) btn.disabled = false;
      }
    });
  };

  renderList();
}

async function openPatientDetail(patientId, preferredTab = null) {
  state.activePatientId = patientId;
  state.view = 'patient-detail';
  const patient = getActivePatient();
  state.evolutions = await service.listEvolutions(patientId);

  if (preferredTab) {
    state.activeTab = preferredTab;
  } else if (patient?.status === 'alta') {
    state.activeTab = 'discharge';
  } else if (patient?.assessment) {
    state.activeTab = 'evolutions';
  } else {
    state.activeTab = 'assessment';
  }
  render();
}

/* ==========================================================================
   Modal de Cadastro / Edição de Paciente
   ========================================================================== */

function closeModal() {
  modalRoot.innerHTML = '';
}

function openPatientModal(patient = null) {
  const isEdit = Boolean(patient);
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="patient-modal-backdrop">
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-dialog__header">
          <h2 id="modal-title">${isEdit ? 'Editar Paciente' : 'Novo Paciente'}</h2>
          <button type="button" class="btn btn--ghost" id="btn-close-modal" aria-label="Fechar">
            ${renderIcon('x', 20)}
          </button>
        </div>
        <form id="patient-form" class="form-grid">
          <label class="field">
            <span class="field__label">Nome completo *</span>
            <input type="text" name="name" class="input" required placeholder="Ex: Maria Aparecida Santos" value="${escapeHtml(patient?.name || '')}" />
          </label>
          <div class="form-grid form-grid--2">
            <label class="field">
              <span class="field__label">CPF</span>
              <input type="text" name="cpf" class="input" placeholder="000.000.000-00" value="${escapeHtml(patient?.cpf || '')}" />
            </label>
            <label class="field">
              <span class="field__label">Cartão SUS (CNS)</span>
              <input type="text" name="cartaoSus" class="input" placeholder="000 0000 0000 0000" value="${escapeHtml(patient?.cartaoSus || '')}" />
            </label>
          </div>
          <div class="form-grid form-grid--2">
            <label class="field">
              <span class="field__label">Data de nascimento</span>
              <input type="date" name="birthDate" class="input" value="${escapeHtml(patient?.birthDate || '')}" />
            </label>
            <label class="field">
              <span class="field__label">Telefone / WhatsApp</span>
              <input type="tel" name="phone" class="input" placeholder="(62) 99999-0000" value="${escapeHtml(patient?.phone || '')}" />
            </label>
          </div>
          <div class="form-grid form-grid--2">
            <label class="field">
              <span class="field__label">Profissão</span>
              <input type="text" name="profession" class="input" placeholder="Ex: Auxiliar Administrativa" value="${escapeHtml(patient?.profession || '')}" />
            </label>
            <label class="field">
              <span class="field__label">Diagnóstico Clínico (Médico)</span>
              <input type="text" name="diagnosis" class="input" placeholder="Ex: Lombalgia crônica, pós-op LCA..." value="${escapeHtml(patient?.diagnosis || '')}" />
            </label>
          </div>
          <div class="modal-dialog__footer">
            ${
              isEdit
                ? `<button type="button" id="btn-delete-patient" class="btn btn--danger-ghost" style="margin-right:auto">${renderIcon('trash', 16)}<span>Excluir</span></button>`
                : ''
            }
            <button type="button" class="btn btn--secondary" id="btn-cancel-modal">Cancelar</button>
            <button type="submit" class="btn btn--primary">${isEdit ? 'Salvar alterações' : 'Criar e Avaliar'}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeModal);
  document.getElementById('patient-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'patient-modal-backdrop') closeModal();
  });

  document.getElementById('btn-delete-patient')?.addEventListener('click', async () => {
    if (!window.confirm(`Deseja excluir o paciente "${patient.name}" e todas as suas evoluções?`)) {
      return;
    }
    try {
      await service.deletePatient(patient.id);
      closeModal();
      showToast('Paciente excluído.');
      await navigateTo('patients');
    } catch (err) {
      showToast(err?.message || 'Erro ao excluir paciente.', 'error');
    }
  });

  document.getElementById('patient-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      name: String(fd.get('name') || '').trim(),
      cpf: formatCpf(String(fd.get('cpf') || '')),
      cartaoSus: formatCartaoSus(String(fd.get('cartaoSus') || '')),
      birthDate: String(fd.get('birthDate') || ''),
      phone: String(fd.get('phone') || '').trim(),
      profession: String(fd.get('profession') || '').trim(),
      diagnosis: String(fd.get('diagnosis') || '').trim(),
    };
    if (!payload.name) return;

    try {
      if (isEdit) {
        await service.updatePatient(patient.id, payload);
        await refreshPatients();
        closeModal();
        showToast('Dados do paciente atualizados.');
        render();
      } else {
        const created = await service.createPatient(payload);
        await refreshPatients();
        closeModal();
        showToast('Paciente cadastrado! Preencha a avaliação inicial.');
        await openPatientDetail(created.id, 'assessment');
      }
    } catch (err) {
      showToast(err?.message || 'Erro ao salvar paciente.', 'error');
    }
  });
}

/* ==========================================================================
   Tela 2: Área do Paciente (Avaliação | Evoluções | Alta)
   ========================================================================== */

function renderEvaTrendChart(series = []) {
  if (series.length < 2) return '';
  const width = 640;
  const height = 135;
  const padX = 36;
  const padY = 22;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const points = series.map((item, idx) => {
    const x = padX + (series.length === 1 ? chartW / 2 : (idx / (series.length - 1)) * chartW);
    const y = padY + ((10 - item.eva) / 10) * chartH;
    return { ...item, x, y };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return `
    <div class="evo-chart-card">
      <div class="section-heading" style="margin-bottom:8px;">
        <div>
          <h3>Evolução da Dor (EVA 0–10)</h3>
          <p>Acompanhamento visual da dor da avaliação inicial até as sessões mais recentes</p>
        </div>
      </div>
      <svg viewBox="0 0 ${width} ${height}" class="evo-chart-svg" role="img" aria-label="Gráfico de evolução da dor EVA">
        <line x1="${padX}" y1="${padY}" x2="${width - padX}" y2="${padY}" stroke="#e2e8e5" stroke-dasharray="3 3" />
        <line x1="${padX}" y1="${padY + chartH / 2}" x2="${width - padX}" y2="${padY + chartH / 2}" stroke="#e2e8e5" stroke-dasharray="3 3" />
        <line x1="${padX}" y1="${padY + chartH}" x2="${width - padX}" y2="${padY + chartH}" stroke="#cbd5d1" />
        <text x="10" y="${padY + 4}" font-size="10" fill="#708580">10</text>
        <text x="14" y="${padY + chartH / 2 + 4}" font-size="10" fill="#708580">5</text>
        <text x="14" y="${padY + chartH + 4}" font-size="10" fill="#708580">0</text>
        <polyline fill="none" stroke="#0f766e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />
        ${points
          .map((p) => {
            const desc = getEvaDescriptor(p.eva);
            return `
              <g>
                <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5.5" fill="${desc.color}" stroke="#ffffff" stroke-width="2" />
                <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${desc.color}">${p.eva}</text>
                <text x="${p.x.toFixed(1)}" y="${height - 4}" text-anchor="middle" font-size="10.5" fill="#4c615c">${escapeHtml(p.label)}</text>
              </g>
            `;
          })
          .join('')}
      </svg>
    </div>
  `;
}

function renderPatientDetailView() {
  const patient = getActivePatient();
  if (!patient) {
    navigateTo('patients');
    return;
  }

  const age = computeAge(patient.birthDate);
  const progress = computePatientProgress(patient, state.evolutions);

  const bannerHtml = `
    <section class="patient-banner">
      <button type="button" class="patient-banner__back" id="btn-back-patients">
        ${renderIcon('arrowLeft', 16)}
        <span>Voltar para Meus Pacientes</span>
      </button>
      <div class="patient-banner__top">
        <div>
          <h1>${escapeHtml(patient.name)}</h1>
          <div class="patient-banner__info">
            ${patient.diagnosis ? `<span><strong>Diagnóstico:</strong> ${escapeHtml(patient.diagnosis)}</span>` : ''}
            ${patient.cpf ? `<span><strong>CPF:</strong> ${escapeHtml(patient.cpf)}</span>` : ''}
            ${patient.cartaoSus ? `<span><strong>SUS:</strong> ${escapeHtml(patient.cartaoSus)}</span>` : ''}
            ${age !== null ? `<span>${age} anos</span>` : ''}
            ${patient.phone ? `<span>${renderIcon('phone', 14)} ${escapeHtml(patient.phone)}</span>` : ''}
          </div>
        </div>
        <div class="patient-banner__actions">
          <button type="button" id="btn-edit-patient" class="btn btn--secondary btn--sm">
            ${renderIcon('edit', 15)}
            <span>Editar</span>
          </button>
          <button type="button" id="btn-quick-print-assessment" class="btn btn--soft btn--sm">
            ${renderIcon('printer', 15)}
            <span>PDF Avaliação ACB</span>
          </button>
          ${
            state.evolutions.length > 0
              ? `<button type="button" id="btn-quick-print-evolution" class="btn btn--soft btn--sm">
                  ${renderIcon('printer', 15)}
                  <span>PDF Evolução ACB</span>
                </button>`
              : ''
          }
          ${
            patient.discharge
              ? `<button type="button" id="btn-quick-print-discharge" class="btn btn--soft btn--sm">
                  ${renderIcon('printer', 15)}
                  <span>PDF Alta ACB</span>
                </button>`
              : ''
          }
        </div>
      </div>
    </section>

    <div class="workflow-tabs" role="tablist">
      <button type="button" class="workflow-tab ${state.activeTab === 'assessment' ? 'is-active' : ''}" data-tab="assessment">
        ${renderIcon('clipboardCheck', 18)}
        <span>Avaliação</span>
      </button>
      <button type="button" class="workflow-tab ${state.activeTab === 'evolutions' ? 'is-active' : ''}" data-tab="evolutions">
        ${renderIcon('activity', 18)}
        <span>Evoluções</span>
        <span class="workflow-tab__count">${state.evolutions.length}</span>
      </button>
      <button type="button" class="workflow-tab ${state.activeTab === 'discharge' ? 'is-active' : ''}" data-tab="discharge">
        ${renderIcon('award', 18)}
        <span>Alta</span>
      </button>
    </div>

    <div id="tab-content"></div>
  `;

  renderAppFrame(bannerHtml);

  document.getElementById('btn-back-patients')?.addEventListener('click', () => navigateTo('patients'));
  document.getElementById('btn-edit-patient')?.addEventListener('click', () => openPatientModal(patient));
  document.getElementById('btn-quick-print-assessment')?.addEventListener('click', () => {
    triggerPrintDocument(
      buildAssessmentPrintHtml(patient, state.profile, { blank: !patient.assessment }),
      `Avaliacao_ACB_${patient.name.replace(/\s+/g, '_')}`
    );
  });
  document.getElementById('btn-quick-print-evolution')?.addEventListener('click', () => {
    triggerPrintDocument(
      buildEvolutionPrintHtml(patient, state.evolutions, state.profile),
      `Evolucao_ACB_${patient.name.replace(/\s+/g, '_')}`
    );
  });
  document.getElementById('btn-quick-print-discharge')?.addEventListener('click', () => {
    triggerPrintDocument(
      buildDischargePrintHtml(patient, state.evolutions, state.profile),
      `Alta_ACB_${patient.name.replace(/\s+/g, '_')}`
    );
  });

  appShell.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderPatientDetailView();
    });
  });

  const tabContainer = document.getElementById('tab-content');
  if (state.activeTab === 'assessment') {
    mountAssessmentTab(tabContainer, patient);
  } else if (state.activeTab === 'evolutions') {
    mountEvolutionsTab(tabContainer, patient, progress);
  } else {
    mountDischargeTab(tabContainer, patient, progress);
  }
}

/* ---------- Aba 1: Avaliação Inicial ---------- */

function mountAssessmentTab(container, patient) {
  const existing = patient.assessment || {};
  const draft = {
    specialty: [...(existing.specialty || [])],
    bodyRegions: [...(existing.bodyRegions || [])],
    evaInitial:
      existing.evaInitial !== undefined && existing.evaInitial !== null
        ? Number(existing.evaInitial)
        : 0,
    evaWorst: existing.evaWorst ?? '',
    evaBest: existing.evaBest ?? '',
    painLocation: existing.painLocation || '',
    painTypes: [...(existing.painTypes || [])],
    aggravatingFactors: existing.aggravatingFactors || '',
    relievingFactors: existing.relievingFactors || '',
    chiefComplaint: existing.chiefComplaint || '',
    hma: existing.hma || '',
    pastMedicalHistory: existing.pastMedicalHistory || '',
    medications: existing.medications || '',
    inspection: [...(existing.inspection || [])],
    inspectionNotes: existing.inspectionNotes || '',
    palpation: existing.palpation || '',
    admStatus: existing.admStatus || '',
    admRows: Array.isArray(existing.admRows)
      ? existing.admRows.map((r) => ({ ...r }))
      : [{ joint: '', active: '', passive: '', notes: '' }],
    strengthStatus: existing.strengthStatus || '',
    strengthRows: Array.isArray(existing.strengthRows)
      ? existing.strengthRows.map((r) => ({ ...r }))
      : [{ muscle: '', right: '', left: '' }],
    postureGait: existing.postureGait || '',
    physioDiagnosis: existing.physioDiagnosis || '',
    shortTermGoals: existing.shortTermGoals || '',
    longTermGoals: existing.longTermGoals || '',
    symptoms: [...(existing.symptoms || [])],
    objectives: [...(existing.objectives || [])],
    notes: existing.notes || '',
    completedAt: existing.completedAt || todayIsoDate(),
  };

  let guardianTerm = false;

  const renderAdmRowsHtml = () =>
    draft.admRows
      .map(
        (row, idx) => `
          <div class="acb-form-row acb-form-row--adm" data-adm-idx="${idx}">
            <input type="text" class="input input--sm" data-adm-field="joint" placeholder="Articulação / Mov." value="${escapeHtml(row.joint || '')}" />
            <input type="text" class="input input--sm" data-adm-field="active" placeholder="Ativa" value="${escapeHtml(row.active || '')}" />
            <input type="text" class="input input--sm" data-adm-field="passive" placeholder="Passiva" value="${escapeHtml(row.passive || '')}" />
            <input type="text" class="input input--sm" data-adm-field="notes" placeholder="Obs." value="${escapeHtml(row.notes || '')}" />
          </div>
        `
      )
      .join('');

  const renderStrengthRowsHtml = () =>
    draft.strengthRows
      .map(
        (row, idx) => `
          <div class="acb-form-row acb-form-row--oxford" data-str-idx="${idx}">
            <input type="text" class="input input--sm" data-str-field="muscle" placeholder="Músculo / Grupo Muscular" value="${escapeHtml(row.muscle || '')}" />
            <input type="text" class="input input--sm" data-str-field="right" placeholder="Grau D (0-5)" value="${escapeHtml(row.right || '')}" />
            <input type="text" class="input input--sm" data-str-field="left" placeholder="Grau E (0-5)" value="${escapeHtml(row.left || '')}" />
          </div>
        `
      )
      .join('');

  container.innerHTML = `
    <div class="card">
      <div class="section-heading">
        <div>
          <h2>1. Área Ortopédica</h2>
          <p>Toque nos ícones que representam o quadro ortopédico do paciente</p>
        </div>
        <input type="date" id="assess-date" class="input" style="width:auto;" value="${escapeHtml(draft.completedAt)}" aria-label="Data da avaliação" />
      </div>
      ${renderIconGrid({ groupId: 'specialty', items: CATALOG.specialties, selected: draft.specialty })}

      <hr class="divider" />

      <div class="section-heading">
        <div>
          <h2>2. Mapa Corporal</h2>
          <p>Clique nas regiões afetadas diretamente na silhueta ou nos botões</p>
        </div>
      </div>
      ${renderBodyMap(draft.bodyRegions)}

      <hr class="divider" />

      <div class="section-heading">
        <div>
          <h2>3. Dor e Anamnese (Ficha ACB)</h2>
          <p>Selecione a EVA atual e os cliques da dor; complemente os campos da ficha se desejar</p>
        </div>
      </div>
      ${renderEvaScale({ id: 'assess-eva', value: draft.evaInitial, label: 'EVA Dor Atual (0 a 10)' })}

      <div style="margin-top:16px;">
        <h3 style="font-size:14px;margin:0 0 8px;color:var(--text-secondary);">Tipo de Dor (Ficha ACB)</h3>
        ${renderIconGrid({ groupId: 'painTypes', items: CATALOG.painTypes, selected: draft.painTypes, compact: true })}
      </div>

      <div class="form-grid" style="margin-top:16px;">
        <label class="field">
          <span class="field__label">Queixa Principal (QP)</span>
          <input type="text" id="assess-qp" class="input" placeholder="Ex: Dor lombar há 6 meses..." value="${escapeHtml(draft.chiefComplaint)}" />
        </label>
        <label class="field">
          <span class="field__label">História da Moléstia Atual (HMA)</span>
          <textarea id="assess-hma" class="textarea" placeholder="Início dos sintomas, causa, evolução...">${escapeHtml(draft.hma)}</textarea>
        </label>
        <div class="form-grid form-grid--3">
          <label class="field">
            <span class="field__label">Localização da Dor</span>
            <input type="text" id="assess-pain-loc" class="input" placeholder="Ex: L4-L5, face anterior do joelho..." value="${escapeHtml(draft.painLocation)}" />
          </label>
          <label class="field">
            <span class="field__label">Pior dor (EVA 0-10)</span>
            <input type="number" min="0" max="10" id="assess-eva-worst" class="input" placeholder="0 a 10" value="${escapeHtml(draft.evaWorst)}" />
          </label>
          <label class="field">
            <span class="field__label">Melhor dor (EVA 0-10)</span>
            <input type="number" min="0" max="10" id="assess-eva-best" class="input" placeholder="0 a 10" value="${escapeHtml(draft.evaBest)}" />
          </label>
        </div>
        <div class="form-grid form-grid--2">
          <label class="field">
            <span class="field__label">Fatores de Piora</span>
            <input type="text" id="assess-aggravating" class="input" placeholder="Ex: Ficar sentado, subir escadas..." value="${escapeHtml(draft.aggravatingFactors)}" />
          </label>
          <label class="field">
            <span class="field__label">Fatores de Melhora</span>
            <input type="text" id="assess-relieving" class="input" placeholder="Ex: Repouso, crioterapia..." value="${escapeHtml(draft.relievingFactors)}" />
          </label>
        </div>
        <div class="form-grid form-grid--2">
          <label class="field">
            <span class="field__label">História Médica Pregressa</span>
            <input type="text" id="assess-hmp" class="input" placeholder="Doenças associadas, cirurgias, fraturas..." value="${escapeHtml(draft.pastMedicalHistory)}" />
          </label>
          <label class="field">
            <span class="field__label">Uso de Medicamentos</span>
            <input type="text" id="assess-meds" class="input" placeholder="Medicamentos em uso..." value="${escapeHtml(draft.medications)}" />
          </label>
        </div>
      </div>

      <hr class="divider" />

      <div class="section-heading">
        <div>
          <h2>4. Exame Físico (Inspeção, ADM e Força)</h2>
          <p>Clique nos achados de inspeção e preencha ADM / Oxford se desejar incluir na Ficha ACB</p>
        </div>
      </div>
      ${renderIconGrid({ groupId: 'inspection', items: CATALOG.inspectionFindings, selected: draft.inspection, compact: true })}

      <div class="form-grid" style="margin-top:14px;">
        <div class="form-grid form-grid--2">
          <label class="field">
            <span class="field__label">Observações da Inspeção</span>
            <input type="text" id="assess-insp-notes" class="input" placeholder="Ex: Cicatriz cirúrgica limpa..." value="${escapeHtml(draft.inspectionNotes)}" />
          </label>
          <label class="field">
            <span class="field__label">Palpação (pontos dolorosos, tônus)</span>
            <input type="text" id="assess-palpation" class="input" placeholder="Ex: Pontos gatilho paravertebrais..." value="${escapeHtml(draft.palpation)}" />
          </label>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="field__label">Amplitude de Movimento (ADM)</span>
            <button type="button" id="btn-add-adm-row" class="btn btn--ghost btn--sm">${renderIcon('plus', 14)}<span>Linha ADM</span></button>
          </div>
          <div style="margin-bottom:10px;">
            ${renderIconGrid({ groupId: 'admStatus', items: CATALOG.admStatus, selected: draft.admStatus, single: true, compact: true })}
          </div>
          <div id="adm-rows-container" class="form-grid" style="gap:8px;">
            ${renderAdmRowsHtml()}
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="field__label">Força Muscular (Oxford 0–5)</span>
            <button type="button" id="btn-add-str-row" class="btn btn--ghost btn--sm">${renderIcon('plus', 14)}<span>Linha Força</span></button>
          </div>
          <div style="margin-bottom:10px;">
            ${renderIconGrid({ groupId: 'strengthStatus', items: CATALOG.strengthStatus, selected: draft.strengthStatus, single: true, compact: true })}
          </div>
          <div id="str-rows-container" class="form-grid" style="gap:8px;">
            ${renderStrengthRowsHtml()}
          </div>
        </div>

        <label class="field">
          <span class="field__label">Avaliação Postural / Marcha</span>
          <input type="text" id="assess-posture" class="input" placeholder="Ex: Marcha independente, retificação lombar..." value="${escapeHtml(draft.postureGait)}" />
        </label>
      </div>

      <hr class="divider" />

      <div class="section-heading">
        <div>
          <h2>5. Sinais e Sintomas</h2>
          <p>Selecione todos os achados presentes</p>
        </div>
      </div>
      ${renderIconGrid({ groupId: 'symptoms', items: CATALOG.symptoms, selected: draft.symptoms })}

      <hr class="divider" />

      <div class="section-heading">
        <div>
          <h2>6. Diagnóstico e Objetivos Terapêuticos</h2>
          <p>Defina as metas do plano de tratamento</p>
        </div>
      </div>
      ${renderIconGrid({ groupId: 'objectives', items: CATALOG.objectives, selected: draft.objectives })}

      <div class="form-grid" style="margin-top:14px;">
        <label class="field">
          <span class="field__label">Diagnóstico Fisioterapêutico</span>
          <input type="text" id="assess-physio-diag" class="input" placeholder="Ex: Disfunção biomecânica lombar..." value="${escapeHtml(draft.physioDiagnosis)}" />
        </label>
        <div class="form-grid form-grid--2">
          <label class="field">
            <span class="field__label">Objetivos — Curto Prazo</span>
            <input type="text" id="assess-goals-short" class="input" placeholder="Ex: Analgesia e controle de edema..." value="${escapeHtml(draft.shortTermGoals)}" />
          </label>
          <label class="field">
            <span class="field__label">Objetivos — Longo Prazo</span>
            <input type="text" id="assess-goals-long" class="input" placeholder="Ex: Retorno às AVDs e trabalho..." value="${escapeHtml(draft.longTermGoals)}" />
          </label>
        </div>
      </div>

      <label class="field" style="margin-top:14px;">
        <span class="field__label">Observações clínicas (opcional)</span>
        <textarea id="assess-notes" class="textarea" placeholder="Detalhes complementares, testes específicos...">${escapeHtml(draft.notes)}</textarea>
      </label>

      <div class="clinical-preview" style="margin-top:16px;">
        <div class="clinical-preview__label">Síntese gerada automaticamente</div>
        <p class="clinical-preview__text" id="assess-preview">${escapeHtml(generateAssessmentText(draft) || 'Clique nos ícones acima para montar automaticamente o resumo da avaliação.')}</p>
      </div>

      <div class="acb-print-options" style="margin-top:14px;display:flex;flex-direction:column;gap:8px;">
        <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--text-secondary);cursor:pointer;">
          <input type="checkbox" id="chk-include-signature" checked />
          <span>
            Incluir <strong>assinatura e carimbo digital</strong> no PDF
            ${
              !state.profile?.signatureDataUrl
                ? ' · <button type="button" id="btn-go-profile-sign" class="link-btn">Cadastrar assinatura em Meu Perfil</button>'
                : ''
            }
          </span>
        </label>
        <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--text-secondary);cursor:pointer;">
          <input type="checkbox" id="chk-guardian-term" />
          <span>Página 2 (Termo): deixar Nome e CPF em branco para <strong>Responsável Legal</strong></span>
        </label>
      </div>

      <div class="action-bar">
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" id="btn-print-assessment-blank" class="btn btn--ghost">
            ${renderIcon('printer', 17)}
            <span>Imprimir Ficha ACB em Branco</span>
          </button>
          <button type="button" id="btn-print-assessment" class="btn btn--secondary">
            ${renderIcon('printer', 17)}
            <span>Imprimir Ficha ACB Preenchida (+ Termo)</span>
          </button>
        </div>
        <button type="button" id="btn-save-assessment" class="btn btn--primary btn--lg">
          ${renderIcon('checkCircle', 18)}
          <span>Salvar Avaliação</span>
        </button>
      </div>
    </div>
  `;

  const updatePreview = () => {
    const previewEl = document.getElementById('assess-preview');
    if (previewEl) {
      previewEl.textContent =
        generateAssessmentText(draft) ||
        'Clique nos ícones acima para montar automaticamente o resumo da avaliação.';
    }
  };

  bindIconGrids(container, draft, updatePreview);
  bindBodyMap(container, draft.bodyRegions, updatePreview);
  bindEvaScale(container, 'assess-eva', (val) => {
    draft.evaInitial = val;
    updatePreview();
  });

  const bindText = (id, key, triggerPreview = false) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      draft[key] = e.target.value;
      if (triggerPreview) updatePreview();
    });
  };

  document.getElementById('assess-date')?.addEventListener('change', (e) => {
    draft.completedAt = e.target.value;
  });
  bindText('assess-qp', 'chiefComplaint', true);
  bindText('assess-hma', 'hma');
  bindText('assess-pain-loc', 'painLocation');
  bindText('assess-eva-worst', 'evaWorst');
  bindText('assess-eva-best', 'evaBest');
  bindText('assess-aggravating', 'aggravatingFactors');
  bindText('assess-relieving', 'relievingFactors');
  bindText('assess-hmp', 'pastMedicalHistory');
  bindText('assess-meds', 'medications');
  bindText('assess-insp-notes', 'inspectionNotes');
  bindText('assess-palpation', 'palpation');
  bindText('assess-posture', 'postureGait');
  bindText('assess-physio-diag', 'physioDiagnosis', true);
  bindText('assess-goals-short', 'shortTermGoals');
  bindText('assess-goals-long', 'longTermGoals');
  bindText('assess-notes', 'notes', true);

  const bindDynamicAdm = () => {
    container.querySelectorAll('[data-adm-idx]').forEach((rowEl) => {
      const idx = Number(rowEl.dataset.admIdx);
      rowEl.querySelectorAll('[data-adm-field]').forEach((inputEl) => {
        inputEl.addEventListener('input', (e) => {
          draft.admRows[idx][inputEl.dataset.admField] = e.target.value;
        });
      });
    });
  };

  const bindDynamicStr = () => {
    container.querySelectorAll('[data-str-idx]').forEach((rowEl) => {
      const idx = Number(rowEl.dataset.strIdx);
      rowEl.querySelectorAll('[data-str-field]').forEach((inputEl) => {
        inputEl.addEventListener('input', (e) => {
          draft.strengthRows[idx][inputEl.dataset.strField] = e.target.value;
        });
      });
    });
  };

  bindDynamicAdm();
  bindDynamicStr();

  document.getElementById('btn-add-adm-row')?.addEventListener('click', () => {
    draft.admRows.push({ joint: '', active: '', passive: '', notes: '' });
    const box = document.getElementById('adm-rows-container');
    if (box) {
      box.innerHTML = renderAdmRowsHtml();
      bindDynamicAdm();
    }
  });

  document.getElementById('btn-add-str-row')?.addEventListener('click', () => {
    draft.strengthRows.push({ muscle: '', right: '', left: '' });
    const box = document.getElementById('str-rows-container');
    if (box) {
      box.innerHTML = renderStrengthRowsHtml();
      bindDynamicStr();
    }
  });

  let includeSignature = true;

  document.getElementById('chk-include-signature')?.addEventListener('change', (e) => {
    includeSignature = Boolean(e.target.checked);
  });

  document.getElementById('btn-go-profile-sign')?.addEventListener('click', () => {
    navigateTo('profile');
  });

  document.getElementById('chk-guardian-term')?.addEventListener('change', (e) => {
    guardianTerm = Boolean(e.target.checked);
  });

  document.getElementById('btn-save-assessment')?.addEventListener('click', async () => {
    try {
      const cleanDraft = {
        ...draft,
        admRows: draft.admRows.filter((r) => r.joint || r.active || r.passive || r.notes),
        strengthRows: draft.strengthRows.filter((r) => r.muscle || r.right || r.left),
      };
      await service.saveAssessment(patient.id, cleanDraft);
      await refreshPatients();
      showToast('Avaliação salva com sucesso!');
      renderPatientDetailView();
    } catch (err) {
      showToast(err?.message || 'Erro ao salvar avaliação.', 'error');
    }
  });

  const printAssessment = (blankMode) => {
    const previewPatient = {
      ...patient,
      assessment: {
        ...draft,
        admRows: draft.admRows.filter((r) => r.joint || r.active || r.passive || r.notes),
        strengthRows: draft.strengthRows.filter((r) => r.muscle || r.right || r.left),
        generatedText: generateAssessmentText(draft),
      },
    };
    triggerPrintDocument(
      buildAssessmentPrintHtml(previewPatient, state.profile, {
        blank: blankMode,
        guardianTerm,
        includeSignature,
      }),
      `Avaliacao_ACB_${patient.name.replace(/\s+/g, '_')}`
    );
  };

  document.getElementById('btn-print-assessment')?.addEventListener('click', () => printAssessment(false));
  document.getElementById('btn-print-assessment-blank')?.addEventListener('click', () => printAssessment(true));
}

/* ---------- Aba 2: Evoluções por Sessão ---------- */

function mountEvolutionsTab(container, patient, progress) {
  const defaultEva =
    patient.lastEva !== null && patient.lastEva !== undefined
      ? Number(patient.lastEva)
      : patient.assessment?.evaInitial ?? 0;

  const evoDraft = {
    date: todayIsoDate(),
    arrivalState: [],
    eva: defaultEva,
    procedures: [],
    response: ['boa_tolerancia'],
    notes: '',
  };

  container.innerHTML = `
    ${renderEvaTrendChart(progress.evaSeries)}

    <div class="card">
      <div class="section-heading">
        <div>
          <h2>Nova Evolução Rápida</h2>
          <p>Clique nos ícones da sessão para registrar em segundos</p>
        </div>
        <input type="date" id="evo-date" class="input" style="width:auto;" value="${escapeHtml(evoDraft.date)}" aria-label="Data da sessão" />
      </div>

      <h3 style="font-size:14px;margin:0 0 10px;color:var(--text-secondary);">Como o paciente chegou</h3>
      ${renderIconGrid({ groupId: 'arrivalState', items: CATALOG.arrivalStates, selected: evoDraft.arrivalState, compact: true })}

      <div style="margin:18px 0;">
        ${renderEvaScale({ id: 'evo-eva', value: evoDraft.eva, label: 'EVA do dia (0 a 10)' })}
      </div>

      <h3 style="font-size:14px;margin:0 0 10px;color:var(--text-secondary);">Condutas realizadas</h3>
      ${renderIconGrid({ groupId: 'procedures', items: CATALOG.procedures, selected: evoDraft.procedures, compact: true })}

      <h3 style="font-size:14px;margin:18px 0 10px;color:var(--text-secondary);">Resposta à sessão</h3>
      ${renderIconGrid({ groupId: 'response', items: CATALOG.sessionResponses, selected: evoDraft.response, compact: true })}

      <label class="field" style="margin-top:16px;">
        <span class="field__label">Observação curta (opcional)</span>
        <input type="text" id="evo-notes" class="input" placeholder="Ex: Aumentada carga nos exercícios, boa execução..." />
      </label>

      <div class="clinical-preview" style="margin-top:14px;">
        <div class="clinical-preview__label">Texto da evolução (automático)</div>
        <p class="clinical-preview__text" id="evo-preview">${escapeHtml(generateEvolutionText(evoDraft))}</p>
      </div>

      <div class="action-bar">
        <span style="font-size:13px;color:var(--text-muted);">Salvo com data e histórico da dor EVA</span>
        <button type="button" id="btn-add-evolution" class="btn btn--primary btn--lg">
          ${renderIcon('plus', 18)}
          <span>Registrar Evolução</span>
        </button>
      </div>
    </div>

    <div class="card">
      <div class="section-heading">
        <div>
          <h2>Histórico de Sessões (${state.evolutions.length})</h2>
          <p>Mais recentes primeiro</p>
        </div>
        <button type="button" id="btn-print-evolutions" class="btn btn--secondary btn--sm">
          ${renderIcon('printer', 16)}
          <span>Imprimir Ficha de Evolução (ACB)</span>
        </button>
      </div>

      ${
        state.evolutions.length === 0
          ? `<div class="empty-state" style="padding:26px 16px;">
              <h3>Nenhuma evolução registrada ainda</h3>
              <p style="margin-bottom:0;">Selecione os ícones acima e clique em <strong>Registrar Evolução</strong>.</p>
            </div>`
          : `<div class="timeline">
              ${state.evolutions
                .map((evo, index) => {
                  const sessionNumber = state.evolutions.length - index;
                  const evaDesc = getEvaDescriptor(evo.eva);
                  const procLabels = mapIdsToLabels(evo.procedures, CATALOG.procedures);
                  const arrivalLabels = mapIdsToLabels(evo.arrivalState, CATALOG.arrivalStates);
                  const text = evo.generatedText || generateEvolutionText(evo);
                  return `
                    <article class="timeline-item">
                      <div class="timeline-item__header">
                        <div class="timeline-item__date">
                          ${renderIcon('calendar', 16)}
                          <span>Sessão #${sessionNumber} · ${escapeHtml(formatDateBr(evo.date))}</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;">
                          ${
                            evo.eva !== null && evo.eva !== undefined
                              ? `<span class="tag" style="color:${evaDesc.color};font-weight:700;">EVA ${evo.eva}/10</span>`
                              : ''
                          }
                          <button type="button" class="btn btn--danger-ghost btn--sm" data-delete-evo="${escapeHtml(evo.id)}" title="Excluir evolução" aria-label="Excluir evolução">
                            ${renderIcon('trash', 15)}
                          </button>
                        </div>
                      </div>
                      <div class="tag-row">
                        ${arrivalLabels.map((l) => `<span class="tag">${escapeHtml(l)}</span>`).join('')}
                        ${procLabels.map((l) => `<span class="tag tag--teal">${escapeHtml(l)}</span>`).join('')}
                      </div>
                      <p style="margin:0;font-size:14px;color:var(--text-secondary);">${escapeHtml(text)}</p>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;

  const updatePreview = () => {
    const el = document.getElementById('evo-preview');
    if (el) el.textContent = generateEvolutionText(evoDraft);
  };

  bindIconGrids(container, evoDraft, updatePreview);
  bindEvaScale(container, 'evo-eva', (val) => {
    evoDraft.eva = val;
    updatePreview();
  });

  document.getElementById('evo-date')?.addEventListener('change', (e) => {
    evoDraft.date = e.target.value;
  });
  document.getElementById('evo-notes')?.addEventListener('input', (e) => {
    evoDraft.notes = e.target.value;
    updatePreview();
  });

  document.getElementById('btn-add-evolution')?.addEventListener('click', async () => {
    if (!evoDraft.procedures.length && !evoDraft.arrivalState.length && !evoDraft.notes.trim()) {
      showToast('Selecione pelo menos um ícone da sessão antes de registrar.', 'error');
      return;
    }
    try {
      await service.addEvolution(patient.id, evoDraft);
      await refreshPatients();
      state.evolutions = await service.listEvolutions(patient.id);
      showToast('Evolução registrada!');
      renderPatientDetailView();
    } catch (err) {
      showToast(err?.message || 'Erro ao registrar evolução.', 'error');
    }
  });

  document.getElementById('btn-print-evolutions')?.addEventListener('click', () => {
    triggerPrintDocument(
      buildEvolutionPrintHtml(patient, state.evolutions, state.profile),
      `Evolucao_ACB_${patient.name.replace(/\s+/g, '_')}`
    );
  });

  container.querySelectorAll('[data-delete-evo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Excluir esta evolução do histórico?')) return;
      try {
        await service.deleteEvolution(patient.id, btn.dataset.deleteEvo);
        await refreshPatients();
        state.evolutions = await service.listEvolutions(patient.id);
        showToast('Evolução removida.');
        renderPatientDetailView();
      } catch (err) {
        showToast(err?.message || 'Erro ao excluir evolução.', 'error');
      }
    });
  });
}

/* ---------- Aba 3: Alta Fisioterapêutica ---------- */

function mountDischargeTab(container, patient, progress) {
  const existing = patient.discharge || {};
  const draft = {
    completedAt: existing.completedAt || todayIsoDate(),
    reason: existing.reason || 'alta_clinica',
    evaFinal:
      existing.evaFinal !== undefined && existing.evaFinal !== null
        ? Number(existing.evaFinal)
        : progress.evaFinal ?? 0,
    functionalStatus: [...(existing.functionalStatus || [])],
    homeGuidance: [...(existing.homeGuidance || [])],
    notes: existing.notes || '',
  };

  const getMetrics = () => ({
    ...progress,
    evaFinal: draft.evaFinal,
    evaDelta:
      progress.evaInitial !== null && draft.evaFinal !== null
        ? progress.evaInitial - draft.evaFinal
        : null,
  });

  const m = getMetrics();
  const deltaText =
    m.evaDelta === null
      ? '—'
      : m.evaDelta > 0
      ? `-${m.evaDelta} pts (melhora)`
      : m.evaDelta < 0
      ? `+${Math.abs(m.evaDelta)} pts`
      : 'Estável';

  container.innerHTML = `
    <div class="card">
      <div class="section-heading">
        <div>
          <h2>Resumo de Evolução para Alta</h2>
          <p>Comparativo automático entre avaliação inicial e momento da alta</p>
        </div>
        <input type="date" id="discharge-date" class="input" style="width:auto;" value="${escapeHtml(draft.completedAt)}" aria-label="Data da alta" />
      </div>

      <div class="kpi-strip">
        <div class="kpi-box">
          <span>Sessões realizadas</span>
          <strong>${m.sessionCount}</strong>
        </div>
        <div class="kpi-box">
          <span>EVA Inicial</span>
          <strong>${m.evaInitial !== null ? `${m.evaInitial}/10` : '—'}</strong>
        </div>
        <div class="kpi-box">
          <span>EVA na Alta</span>
          <strong id="kpi-eva-final">${draft.evaFinal}/10</strong>
        </div>
        <div class="kpi-box">
          <span>Variação da Dor</span>
          <strong id="kpi-eva-delta" style="font-size:16px;color:var(--primary);">${escapeHtml(deltaText)}</strong>
        </div>
      </div>

      <h3 style="font-size:14.5px;margin:0 0 10px;">1. Motivo da Alta</h3>
      ${renderIconGrid({ groupId: 'reason', items: CATALOG.dischargeReasons, selected: draft.reason, single: true })}

      <div style="margin:20px 0;">
        ${renderEvaScale({ id: 'discharge-eva', value: draft.evaFinal, label: '2. Dor na Alta (EVA Final 0 a 10)' })}
      </div>

      <h3 style="font-size:14.5px;margin:0 0 10px;">3. Condição Funcional na Alta</h3>
      ${renderIconGrid({ groupId: 'functionalStatus', items: CATALOG.functionalStatus, selected: draft.functionalStatus })}

      <h3 style="font-size:14.5px;margin:20px 0 10px;">4. Orientações Pós-Alta ao Paciente</h3>
      ${renderIconGrid({ groupId: 'homeGuidance', items: CATALOG.homeGuidance, selected: draft.homeGuidance })}

      <label class="field" style="margin-top:18px;">
        <span class="field__label">Observações finais (opcional)</span>
        <textarea id="discharge-notes" class="textarea" placeholder="Recomendações finais, frequência dos exercícios em casa...">${escapeHtml(draft.notes)}</textarea>
      </label>

      <div class="clinical-preview" style="margin-top:16px;">
        <div class="clinical-preview__label">Síntese de Alta (incluída no PDF)</div>
        <p class="clinical-preview__text" id="discharge-preview">${escapeHtml(generateDischargeText(draft, m))}</p>
      </div>

      <div class="action-bar">
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" id="btn-print-discharge" class="btn btn--secondary">
            ${renderIcon('printer', 17)}
            <span>Gerar PDF / Imprimir Alta</span>
          </button>
          ${
            patient.status === 'alta'
              ? `<button type="button" id="btn-reopen-patient" class="btn btn--ghost">
                  ${renderIcon('refresh', 16)}
                  <span>Reabrir acompanhamento</span>
                </button>`
              : ''
          }
        </div>
        <button type="button" id="btn-save-discharge" class="btn btn--primary btn--lg">
          ${renderIcon('award', 18)}
          <span>${patient.status === 'alta' ? 'Atualizar Alta' : 'Concluir Alta'}</span>
        </button>
      </div>
    </div>
  `;

  const updatePreview = () => {
    const metrics = getMetrics();
    const previewEl = document.getElementById('discharge-preview');
    if (previewEl) previewEl.textContent = generateDischargeText(draft, metrics);

    const evaFinalEl = document.getElementById('kpi-eva-final');
    if (evaFinalEl) evaFinalEl.textContent = `${draft.evaFinal}/10`;

    const deltaEl = document.getElementById('kpi-eva-delta');
    if (deltaEl) {
      deltaEl.textContent =
        metrics.evaDelta === null
          ? '—'
          : metrics.evaDelta > 0
          ? `-${metrics.evaDelta} pts (melhora)`
          : metrics.evaDelta < 0
          ? `+${Math.abs(metrics.evaDelta)} pts`
          : 'Estável';
    }
  };

  bindIconGrids(container, draft, updatePreview);
  bindEvaScale(container, 'discharge-eva', (val) => {
    draft.evaFinal = val;
    updatePreview();
  });

  document.getElementById('discharge-date')?.addEventListener('change', (e) => {
    draft.completedAt = e.target.value;
  });
  document.getElementById('discharge-notes')?.addEventListener('input', (e) => {
    draft.notes = e.target.value;
    updatePreview();
  });

  document.getElementById('btn-save-discharge')?.addEventListener('click', async () => {
    try {
      await service.saveDischarge(patient.id, draft);
      await refreshPatients();
      showToast('Alta fisioterapêutica salva!');
      renderPatientDetailView();
    } catch (err) {
      showToast(err?.message || 'Erro ao concluir alta.', 'error');
    }
  });

  document.getElementById('btn-reopen-patient')?.addEventListener('click', async () => {
    try {
      await service.reopenPatient(patient.id);
      await refreshPatients();
      showToast('Paciente retornado para acompanhamento.');
      renderPatientDetailView();
    } catch (err) {
      showToast(err?.message || 'Erro ao reabrir paciente.', 'error');
    }
  });

  document.getElementById('btn-print-discharge')?.addEventListener('click', () => {
    const previewPatient = {
      ...patient,
      discharge: { ...draft },
    };
    triggerPrintDocument(
      buildDischargePrintHtml(previewPatient, state.evolutions, state.profile),
      `Alta_${patient.name.replace(/\s+/g, '_')}`
    );
  });
}

/* ==========================================================================
   Tela 3: Meu Perfil (Nome e CREFITO para os PDFs)
   ========================================================================== */

function renderProfileView() {
  const draft = {
    name: state.profile?.name || '',
    crefito: state.profile?.crefito || '',
    specialtyTitle: state.profile?.specialtyTitle || 'Fisioterapeuta · Ortopedia',
    showStamp: state.profile?.showStamp !== false,
    signatureDataUrl: state.profile?.signatureDataUrl || '',
    stampDataUrl: state.profile?.stampDataUrl || '',
  };

  const renderFooterPreviewInner = () => `
    <div class="signature-live-preview__row">
      <div class="signature-live-preview__sig">
        ${
          draft.signatureDataUrl
            ? `<img src="${escapeHtml(draft.signatureDataUrl)}" alt="Prévia da assinatura" class="signature-live-preview__img" />`
            : '<div class="signature-live-preview__placeholder">Desenhe ou envie sua assinatura abaixo</div>'
        }
        <div class="signature-live-preview__line"></div>
        <div class="signature-live-preview__label">Assinatura e Carimbo do Fisioterapeuta</div>
        <div class="signature-live-preview__prof">
          ${escapeHtml(draft.name || 'Profissional')}${draft.crefito ? ` · ${escapeHtml(draft.crefito)}` : ''}
        </div>
      </div>
      ${
        draft.showStamp
          ? renderDigitalStampPreviewHtml({
              name: draft.name,
              specialtyTitle: draft.specialtyTitle,
              crefito: draft.crefito,
              stampDataUrl: draft.stampDataUrl,
            })
          : ''
      }
    </div>
  `;

  const html = `
    <section style="max-width:740px;margin:0 auto;">
      <div class="page-header">
        <div>
          <h1>Meu Perfil, Assinatura e Carimbo</h1>
          <div class="page-header__sub">Estes dados, sua assinatura e seu carimbo saem automaticamente nas fichas em PDF</div>
        </div>
      </div>

      <div class="card">
        <form id="profile-form" class="form-grid">
          <div class="form-grid form-grid--2">
            <label class="field">
              <span class="field__label">Gmail conectado</span>
              <input type="email" class="input" disabled value="${escapeHtml(state.user?.email || '')}" />
            </label>
            <label class="field">
              <span class="field__label">Nome profissional *</span>
              <input type="text" id="prof-name" name="name" class="input" required placeholder="Ex: Hernani Camilo Valinote" value="${escapeHtml(draft.name)}" />
            </label>
          </div>

          <div class="form-grid form-grid--2">
            <label class="field">
              <span class="field__label">CREFITO / Registro Profissional</span>
              <input type="text" id="prof-crefito" name="crefito" class="input" placeholder="Ex: CREFITO 19: 81686-F" value="${escapeHtml(draft.crefito)}" />
            </label>
            <label class="field">
              <span class="field__label">Cargo / Título no Carimbo</span>
              <input type="text" id="prof-title" name="specialtyTitle" class="input" placeholder="Ex: Fisioterapeuta · Ortopedia" value="${escapeHtml(draft.specialtyTitle)}" />
            </label>
          </div>

          <hr class="divider" />

          <div>
            <div class="section-heading" style="margin-bottom:8px;">
              <div>
                <h2 style="font-size:16px;">Assinatura Digital</h2>
                <p>Assine abaixo com o mouse ou dedo (no celular/tablet), ou envie uma foto da sua assinatura em papel branco</p>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <label class="btn btn--secondary btn--sm" style="cursor:pointer;">
                  <span>Enviar foto da assinatura</span>
                  <input type="file" id="input-signature-file" accept="image/png,image/jpeg,image/webp" hidden />
                </label>
                <button type="button" id="btn-clear-signature" class="btn btn--ghost btn--sm">Limpar</button>
              </div>
            </div>
            <div class="signature-pad-box">
              <canvas id="signature-canvas" width="520" height="150" class="signature-canvas"></canvas>
              <span class="signature-pad-box__hint">Assine aqui dentro</span>
            </div>
          </div>

          <hr class="divider" />

          <div>
            <div class="section-heading" style="margin-bottom:10px;">
              <div>
                <h2 style="font-size:16px;">Carimbo Profissional</h2>
                <p>O carimbo digital já é gerado automaticamente com seu nome e CREFITO — ou você pode enviar uma imagem do seu carimbo físico</p>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <label class="btn btn--secondary btn--sm" style="cursor:pointer;">
                  <span>Enviar foto do carimbo (opcional)</span>
                  <input type="file" id="input-stamp-file" accept="image/png,image/jpeg,image/webp" hidden />
                </label>
                ${
                  draft.stampDataUrl
                    ? '<button type="button" id="btn-reset-stamp" class="btn btn--ghost btn--sm">Usar carimbo digital automático</button>'
                    : ''
                }
              </div>
            </div>

            <label style="display:inline-flex;align-items:center;gap:8px;font-size:13.5px;color:var(--text-secondary);cursor:pointer;margin-bottom:12px;">
              <input type="checkbox" id="chk-show-stamp" ${draft.showStamp ? 'checked' : ''} />
              <span>Exibir carimbo nas fichas em PDF (Avaliação, Evolução e Alta)</span>
            </label>

            <div class="signature-live-preview">
              <div class="signature-live-preview__badge">Prévia exata de como sairá no rodapé da Ficha em PDF</div>
              <div id="profile-footer-preview">
                ${renderFooterPreviewInner()}
              </div>
            </div>
          </div>

          <div class="action-bar">
            <span class="status-badge status-badge--active">
              ${renderIcon('shieldCheck', 14)}
              ${isAdmin() ? 'Administrador' : 'Fisioterapeuta'}
            </span>
            <button type="submit" class="btn btn--primary btn--lg">
              ${renderIcon('checkCircle', 18)}
              <span>Salvar Perfil, Assinatura e Carimbo</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  `;

  renderAppFrame(html);

  const updatePreview = () => {
    const el = document.getElementById('profile-footer-preview');
    if (el) el.innerHTML = renderFooterPreviewInner();
  };

  const canvas = document.getElementById('signature-canvas');
  const pad = initSignaturePadCanvas(canvas, {
    onChange(dataUrl) {
      draft.signatureDataUrl = dataUrl;
      updatePreview();
    },
  });

  document.getElementById('prof-name')?.addEventListener('input', (e) => {
    draft.name = e.target.value;
    updatePreview();
  });
  document.getElementById('prof-crefito')?.addEventListener('input', (e) => {
    draft.crefito = e.target.value;
    updatePreview();
  });
  document.getElementById('prof-title')?.addEventListener('input', (e) => {
    draft.specialtyTitle = e.target.value;
    updatePreview();
  });
  document.getElementById('chk-show-stamp')?.addEventListener('change', (e) => {
    draft.showStamp = Boolean(e.target.checked);
    updatePreview();
  });

  document.getElementById('btn-clear-signature')?.addEventListener('click', () => {
    pad.clear();
    draft.signatureDataUrl = '';
    updatePreview();
  });

  document.getElementById('input-signature-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processUploadedInkImage(file, {
        maxWidth: 480,
        maxHeight: 160,
        removeWhiteBg: true,
      });
      pad.clear();
      draft.signatureDataUrl = dataUrl;
      updatePreview();
      showToast('Imagem da assinatura carregada! Clique em Salvar para gravar.');
    } catch (err) {
      showToast(err?.message || 'Erro ao carregar assinatura.', 'error');
    }
  });

  document.getElementById('input-stamp-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processUploadedInkImage(file, {
        maxWidth: 360,
        maxHeight: 180,
        removeWhiteBg: true,
      });
      draft.stampDataUrl = dataUrl;
      draft.showStamp = true;
      const chk = document.getElementById('chk-show-stamp');
      if (chk) chk.checked = true;
      updatePreview();
      showToast('Imagem do carimbo carregada! Clique em Salvar para gravar.');
    } catch (err) {
      showToast(err?.message || 'Erro ao carregar carimbo.', 'error');
    }
  });

  document.getElementById('btn-reset-stamp')?.addEventListener('click', () => {
    draft.stampDataUrl = '';
    updatePreview();
    showToast('Carimbo digital automático restaurado.');
  });

  document.getElementById('profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = draft.name.trim();
    const crefito = draft.crefito.trim();
    const specialtyTitle = draft.specialtyTitle.trim() || 'Fisioterapeuta';
    if (!name) return;

    try {
      const payload = {
        name,
        crefito,
        specialtyTitle,
        showStamp: draft.showStamp,
        signatureDataUrl: draft.signatureDataUrl,
        stampDataUrl: draft.stampDataUrl,
      };
      await service.updateOwnProfile(payload);
      state.profile = { ...state.profile, ...payload };
      showToast('Perfil, assinatura e carimbo salvos com sucesso!');
      renderProfileView();
    } catch (err) {
      showToast(err?.message || 'Erro ao atualizar perfil.', 'error');
    }
  });
}

/* ==========================================================================
   Tela 4: Gestão de Profissionais por Gmail (Apenas Admin)
   ========================================================================== */

function renderTeamView() {
  if (!isAdmin()) {
    navigateTo('patients');
    return;
  }

  const rootEmail = normalizeEmail(INITIAL_ADMIN_EMAIL);

  const html = `
    <section style="max-width:780px;margin:0 auto;">
      <div class="page-header">
        <div>
          <h1>Profissionais Autorizados (Gmail)</h1>
          <div class="page-header__sub">
            Adicione o Gmail dos fisioterapeutas que podem entrar na plataforma. Cada profissional vê apenas os próprios pacientes.
          </div>
        </div>
      </div>

      <div class="card">
        <div class="section-heading">
          <div>
            <h2>Liberar novo profissional por Gmail</h2>
            <p>Assim que adicionado, basta o profissional abrir a página e clicar em "Entrar com Google"</p>
          </div>
        </div>

        <form id="add-team-form" class="form-grid">
          <div class="form-grid form-grid--2">
            <label class="field">
              <span class="field__label">E-mail Gmail *</span>
              <input type="email" name="email" class="input" required placeholder="profissional@gmail.com" />
            </label>
            <label class="field">
              <span class="field__label">Nome do profissional</span>
              <input type="text" name="name" class="input" placeholder="Ex: Dra. Ana Paula" />
            </label>
          </div>
          <div class="form-grid form-grid--2">
            <label class="field">
              <span class="field__label">CREFITO (opcional)</span>
              <input type="text" name="crefito" class="input" placeholder="Ex: CREFITO-3 222333-F" />
            </label>
            <label class="field">
              <span class="field__label">Permissão</span>
              <select name="role" class="select">
                <option value="profissional">Fisioterapeuta (pacientes próprios)</option>
                <option value="admin">Administrador (gerencia Gmails)</option>
              </select>
            </label>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn--primary">
              ${renderIcon('userPlus', 17)}
              <span>Autorizar Gmail</span>
            </button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="section-heading">
          <div>
            <h2>Contas cadastradas (${state.teamUsers.length})</h2>
          </div>
        </div>

        <div class="team-list">
          ${state.teamUsers
            .map((u) => {
              const isRoot = normalizeEmail(u.email) === rootEmail;
              return `
                <div class="team-row">
                  <div class="team-row__info">
                    <div class="team-row__email">
                      ${renderIcon('mail', 16)}
                      <span>${escapeHtml(u.email)}</span>
                      <span class="status-badge ${u.role === 'admin' ? 'status-badge--active' : 'status-badge--discharged'}">
                        ${u.role === 'admin' ? 'Admin' : 'Profissional'}
                      </span>
                      ${
                        !u.active
                          ? '<span class="status-badge status-badge--pending">Desativado</span>'
                          : ''
                      }
                    </div>
                    <div class="team-row__sub">
                      ${escapeHtml(u.name || 'Sem nome cadastrado')}${u.crefito ? ` · ${escapeHtml(u.crefito)}` : ''}
                    </div>
                  </div>
                  <div class="team-row__actions">
                    ${
                      isRoot
                        ? '<span class="tag tag--teal">Admin principal</span>'
                        : `
                          <button type="button" class="btn btn--secondary btn--sm" data-toggle-user="${escapeHtml(u.email)}">
                            ${u.active ? 'Desativar' : 'Reativar'}
                          </button>
                          <button type="button" class="btn btn--danger-ghost btn--sm" data-remove-user="${escapeHtml(u.email)}" title="Remover profissional" aria-label="Remover profissional">
                            ${renderIcon('trash', 16)}
                          </button>
                        `
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    </section>
  `;

  renderAppFrame(html);

  document.getElementById('add-team-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = normalizeEmail(fd.get('email'));
    if (!isValidEmail(email)) {
      showToast('Digite um endereço de e-mail válido.', 'error');
      return;
    }
    try {
      await service.upsertAuthorizedUser({
        email,
        name: String(fd.get('name') || ''),
        crefito: String(fd.get('crefito') || ''),
        role: String(fd.get('role') || 'profissional'),
        active: true,
      });
      await refreshTeam();
      showToast(`Acesso liberado para ${email}!`);
      renderTeamView();
    } catch (err) {
      showToast(err?.message || 'Erro ao adicionar profissional.', 'error');
    }
  });

  appShell.querySelectorAll('[data-toggle-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.dataset.toggleUser;
      const target = state.teamUsers.find((u) => u.email === email);
      if (!target) return;
      try {
        await service.upsertAuthorizedUser({
          ...target,
          active: !target.active,
        });
        await refreshTeam();
        showToast(target.active ? 'Acesso desativado.' : 'Acesso reativado!');
        renderTeamView();
      } catch (err) {
        showToast(err?.message || 'Erro ao atualizar acesso.', 'error');
      }
    });
  });

  appShell.querySelectorAll('[data-remove-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.dataset.removeUser;
      if (!window.confirm(`Remover "${email}" da lista de profissionais autorizados?`)) return;
      try {
        await service.removeAuthorizedUser(email);
        await refreshTeam();
        showToast('Profissional removido.');
        renderTeamView();
      } catch (err) {
        showToast(err?.message || 'Erro ao remover profissional.', 'error');
      }
    });
  });
}

/* ==========================================================================
   Roteador de Renderização & Inicialização
   ========================================================================== */

function render() {
  if (state.authStatus === 'loading') return renderLoadingScreen();
  if (state.authStatus === 'signed_out') return renderSignedOutScreen();
  if (state.authStatus === 'unauthorized') return renderUnauthorizedScreen();
  if (state.authStatus === 'error') return renderAuthErrorScreen();

  if (state.view === 'patient-detail') return renderPatientDetailView();
  if (state.view === 'profile') return renderProfileView();
  if (state.view === 'team') return renderTeamView();
  return renderPatientsView();
}

async function bootstrap() {
  render();
  await service.init(async (auth) => {
    state.authStatus = auth.status;
    state.user = auth.user;
    state.profile = auth.profile;
    state.authError = auth.error || null;

    if (auth.status === 'authorized') {
      await refreshPatients();
      if (service.mode === 'firebase' && service.hasGoogleSheetToken?.()) {
        try {
          const sheetRows = await service.fetchSheetPatients({ silent: true });
          if (Array.isArray(sheetRows) && sheetRows.length > 0) {
            const { createdCount } = await service.importPatientsFromSheet(sheetRows);
            if (createdCount > 0) {
              await refreshPatients();
              showToast(`${createdCount} novo(s) paciente(s) puxado(s) automaticamente da Planilha ACB!`);
            }
          }
        } catch {
          // Sincronização silenciosa; o botão "Puxar da Planilha ACB" continua disponível manualmente
        }
      }
      if (auth.profile?.role === 'admin') {
        await refreshTeam();
      }
    }
    render();
  });
}

bootstrap();
