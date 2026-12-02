/**
 * Montador de documentos A4 oficiais da Associação Comunidade Batista (ACB)
 * para Impressão / Salvar como PDF:
 * 1. Ficha de Avaliação Fisioterapêutica - Ortopedia + Termo de Adesão/Imagem (2 páginas)
 * 2. Ficha de Evolução Fisioterapêutica - Ortopedia
 * 3. Resumo de Alta Fisioterapêutica - Ortopedia
 */
import { BODY_REGIONS, CATALOG, mapIdsToLabels } from '../icons-catalog.js';
import {
  computeAge,
  computePatientProgress,
  escapeHtml,
  formatDateBr,
  generateAssessmentText,
  generateDischargeText,
  generateEvolutionText,
  getEvaDescriptor,
} from '../clinical-text.js';

function renderAcbLogoBox() {
  return `
    <div class="acb-logo-box">
      <img
        src="./assets/logo-acb-oficial.png"
        alt="Logotipo Associação Comunidade Batista (ACB)"
        onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"
      />
      <div class="acb-logo-fallback" style="display:none;">
        <strong>ACB</strong>
        <span>Associação Comunidade Batista</span>
      </div>
    </div>
  `;
}

function renderAcbHeader(documentTitle, subtitle = '') {
  return `
    <header class="acb-header">
      <div class="acb-header__logo">${renderAcbLogoBox()}</div>
      <div class="acb-header__title">
        <p class="acb-header__org">ASSOCIAÇÃO COMUNIDADE BATISTA</p>
        <h1 class="acb-header__doc">${escapeHtml(documentTitle)}</h1>
        ${subtitle ? `<p class="acb-header__sub">${escapeHtml(subtitle)}</p>` : ''}
      </div>
    </header>
  `;
}

function renderBadgeRow(items = []) {
  if (!items.length) return '<span class="print-muted">Nenhum item selecionado</span>';
  return `<div class="print-badges">${items
    .map((item) => `<span class="print-badge">${escapeHtml(item)}</span>`)
    .join('')}</div>`;
}

function renderCheckOption(label, checked) {
  return `<span class="acb-check">${checked ? '(<strong>X</strong>)' : '( &nbsp; )'} ${escapeHtml(label)}</span>`;
}

function renderLineOrValue(value, blank = false, minHeightClass = '') {
  if (blank || !value || !String(value).trim()) {
    return `<span class="acb-line ${minHeightClass}"></span>`;
  }
  return `<span class="acb-value ${minHeightClass}">${escapeHtml(String(value).trim())}</span>`;
}

function renderFooterSignature(
  profile,
  label = 'Assinatura e Carimbo do Fisioterapeuta',
  { includeSignatureAndStamp = true } = {}
) {
  const profName = profile?.name ? escapeHtml(profile.name) : '';
  const profCrefito = profile?.crefito ? escapeHtml(profile.crefito) : '';
  const profTitle = escapeHtml(profile?.specialtyTitle || 'Fisioterapeuta');
  const signatureDataUrl = includeSignatureAndStamp ? profile?.signatureDataUrl || '' : '';
  const showStamp = includeSignatureAndStamp && profile?.showStamp !== false;
  const stampDataUrl = showStamp ? profile?.stampDataUrl || '' : '';

  const stampHtml = showStamp
    ? stampDataUrl
      ? `<div class="acb-stamp-img-wrap"><img src="${escapeHtml(stampDataUrl)}" alt="Carimbo profissional" class="acb-stamp-img" /></div>`
      : `<div class="acb-stamp-box">
          <div class="acb-stamp-box__inner">
            <div class="acb-stamp-box__name">${profName || 'FISIOTERAPEUTA'}</div>
            <div class="acb-stamp-box__title">${profTitle}</div>
            ${profCrefito ? `<div class="acb-stamp-box__crefito">${profCrefito}</div>` : ''}
          </div>
        </div>`
    : '';

  return `
    <footer class="acb-footer">
      <div class="acb-footer-row ${stampHtml ? 'acb-footer-row--with-stamp' : ''}">
        <div class="acb-signature-wrap">
          ${
            signatureDataUrl
              ? `<img src="${escapeHtml(signatureDataUrl)}" alt="Assinatura do profissional" class="acb-signature-img" />`
              : '<div class="acb-signature-spacer"></div>'
          }
          <div class="acb-signature-line"></div>
          <p class="acb-signature-label">${escapeHtml(label)}</p>
          ${profName || profCrefito ? `<p class="acb-signature-prof">${profName}${profName && profCrefito ? ' · ' : ''}${profCrefito}</p>` : ''}
        </div>
        ${stampHtml}
      </div>
    </footer>
  `;
}

function renderPatientBoxCompact(patient) {
  const age = computeAge(patient.birthDate);
  const ageText = age !== null ? ` (${age} anos)` : '';
  return `
    <section class="acb-box">
      <div class="acb-box__title">Dados do Paciente</div>
      <div class="acb-grid acb-grid--12 acb-row-border">
        <div class="acb-col-8 acb-cell acb-cell--border-r">
          <strong>Nome:</strong> <span class="acb-upper">${escapeHtml(patient.name)}</span>
        </div>
        <div class="acb-col-4 acb-cell">
          <strong>Nascimento:</strong> ${escapeHtml(formatDateBr(patient.birthDate))}${escapeHtml(ageText)}
        </div>
      </div>
      <div class="acb-grid acb-grid--12 acb-row-border">
        <div class="acb-col-4 acb-cell acb-cell--border-r">
          <strong>CPF:</strong> <span class="acb-mono">${escapeHtml(patient.cpf || '___________________')}</span>
        </div>
        <div class="acb-col-4 acb-cell acb-cell--border-r">
          <strong>Cartão SUS:</strong> <span class="acb-mono">${escapeHtml(patient.cartaoSus || '___________________')}</span>
        </div>
        <div class="acb-col-4 acb-cell">
          <strong>Telefone:</strong> ${escapeHtml(patient.phone || '_________________')}
        </div>
      </div>
      <div class="acb-grid acb-grid--12">
        <div class="acb-col-12 acb-cell">
          <strong>Diagnóstico Clínico:</strong> ${escapeHtml(patient.diagnosis || '—')}
        </div>
      </div>
    </section>
  `;
}

/**
 * 1. Ficha de Avaliação Fisioterapêutica - Ortopedia + Termo de Adesão (2 páginas A4)
 */
export function buildAssessmentPrintHtml(patient, profile, options = {}) {
  const blank = Boolean(options.blank);
  const guardianTerm = Boolean(options.guardianTerm);
  const includeSignature = options.includeSignature !== false;
  const a = patient.assessment || {};

  const painTypesSet = new Set(blank ? [] : a.painTypes || []);
  const inspectionSet = new Set(blank ? [] : a.inspection || []);
  const regions = blank ? [] : mapIdsToLabels(a.bodyRegions, BODY_REGIONS);
  const painLocText = blank
    ? ''
    : a.painLocation || (regions.length ? regions.join(', ') : '');

  const evaCurrent =
    !blank && a.evaInitial !== null && a.evaInitial !== undefined ? `${a.evaInitial}/10` : '___/10';
  const evaWorst =
    !blank && a.evaWorst !== null && a.evaWorst !== undefined && a.evaWorst !== ''
      ? `${a.evaWorst}/10`
      : '___/10';
  const evaBest =
    !blank && a.evaBest !== null && a.evaBest !== undefined && a.evaBest !== ''
      ? `${a.evaBest}/10`
      : '___/10';

  const admRows = blank ? [] : Array.isArray(a.admRows) ? a.admRows : [];
  const totalAdmRows = Math.max(4, admRows.length);
  const strengthRows = blank ? [] : Array.isArray(a.strengthRows) ? a.strengthRows : [];
  const totalStrengthRows = Math.max(4, strengthRows.length);

  const evalDateText =
    !blank && a.completedAt ? formatDateBr(a.completedAt) : '____/____/______';

  const shortGoals = blank
    ? ''
    : a.shortTermGoals || mapIdsToLabels(a.objectives, CATALOG.objectives).slice(0, 3).join(', ');
  const longGoals = blank
    ? ''
    : a.longTermGoals || mapIdsToLabels(a.objectives, CATALOG.objectives).slice(3).join(', ');

  const physioDiag = blank
    ? ''
    : a.physioDiagnosis || (a.notes ? a.notes : generateAssessmentText(a));

  const hmaText = blank ? '' : a.hma || '';

  return `
    <!-- PÁGINA 1: FICHA DE AVALIAÇÃO FISIOTERAPÊUTICA - ORTOPEDIA -->
    <article class="acb-sheet">
      <div class="acb-sheet__body">
        ${renderAcbHeader('FICHA DE AVALIAÇÃO FISIOTERAPÊUTICA - ORTOPEDIA')}

        <!-- 1. DADOS DE IDENTIFICAÇÃO -->
        <section class="acb-box">
          <div class="acb-box__title">1. Dados de Identificação</div>
          <div class="acb-grid acb-grid--12 acb-row-border">
            <div class="acb-col-4 acb-cell acb-cell--border-r">
              <strong>Data da Avaliação:</strong> <span class="acb-mono">${escapeHtml(evalDateText)}</span>
            </div>
            <div class="acb-col-8 acb-cell">
              <strong>Nome do Paciente:</strong> <span class="acb-upper acb-bold">${escapeHtml(patient.name)}</span>
            </div>
          </div>
          <div class="acb-grid acb-grid--12 acb-row-border">
            <div class="acb-col-4 acb-cell acb-cell--border-r">
              <strong>Data de Nascimento:</strong> <span class="acb-mono">${escapeHtml(patient.birthDate ? formatDateBr(patient.birthDate) : '____/____/______')}</span>
            </div>
            <div class="acb-col-4 acb-cell acb-cell--border-r">
              <strong>CPF:</strong> <span class="acb-mono">${escapeHtml(patient.cpf || '___________________')}</span>
            </div>
            <div class="acb-col-4 acb-cell">
              <strong>Telefone:</strong> ${escapeHtml(patient.phone || '___________________')}
            </div>
          </div>
          <div class="acb-grid acb-grid--12">
            <div class="acb-col-5 acb-cell acb-cell--border-r acb-inline-field">
              <strong>Profissão:</strong>
              ${renderLineOrValue(patient.profession, false)}
            </div>
            <div class="acb-col-7 acb-cell acb-inline-field">
              <strong>Diagnóstico Clínico (Médico):</strong>
              ${renderLineOrValue(patient.diagnosis, false)}
            </div>
          </div>
        </section>

        <!-- 2. ANAMNESE (AVALIAÇÃO SUBJETIVA) -->
        <section class="acb-box">
          <div class="acb-box__title">2. Anamnese (Avaliação Subjetiva)</div>
          <div class="acb-box__pad">
            <div class="acb-inline-field">
              <strong>Queixa Principal (QP):</strong>
              ${renderLineOrValue(a.chiefComplaint, blank)}
            </div>

            <div class="acb-block-field">
              <p><strong>História da Moléstia Atual (HMA)</strong> <span class="acb-hint">(Início dos sintomas, causa, evolução):</span></p>
              ${
                hmaText
                  ? `<div class="acb-text-box">${escapeHtml(hmaText)}</div>`
                  : `<div class="acb-ruled-lines"><div></div><div></div><div></div></div>`
              }
            </div>

            <div class="acb-pain-box">
              <p class="acb-pain-box__title">Características da Dor</p>
              <div class="acb-inline-field">
                <span class="acb-semi">Localização:</span>
                ${renderLineOrValue(painLocText, blank)}
              </div>
              <p class="acb-checks-row">
                <span class="acb-semi">Tipo:</span>
                ${renderCheckOption('Sem dor', painTypesSet.has('sem_dor'))}
                ${renderCheckOption('Queimação', painTypesSet.has('queimacao'))}
                ${renderCheckOption('Pontada', painTypesSet.has('pontada'))}
                ${renderCheckOption('Contínua', painTypesSet.has('continua'))}
                ${renderCheckOption('Pulsátil', painTypesSet.has('pulsatil'))}
                ${renderCheckOption('Irradiada', painTypesSet.has('irradiada'))}
              </p>
              <p class="acb-eva-row">
                <span class="acb-semi">Escala Visual Analógica (EVA 0-10):</span>
                Pior dor: <span class="acb-mono">${escapeHtml(evaWorst)}</span>
                &nbsp;|&nbsp; Dor atual: <span class="acb-mono"><strong>${escapeHtml(evaCurrent)}</strong></span>
                &nbsp;|&nbsp; Melhor dor: <span class="acb-mono">${escapeHtml(evaBest)}</span>
              </p>
              <div class="acb-grid acb-grid--2-gap">
                <div class="acb-inline-field">
                  <span class="acb-semi">Fatores de Piora:</span>
                  ${renderLineOrValue(a.aggravatingFactors, blank)}
                </div>
                <div class="acb-inline-field">
                  <span class="acb-semi">Fatores de Melhora:</span>
                  ${renderLineOrValue(a.relievingFactors, blank)}
                </div>
              </div>
            </div>

            <div class="acb-inline-field">
              <strong>História Médica Pregressa <span class="acb-hint">(Doenças associadas, cirurgias, fraturas)</span>:</strong>
              ${renderLineOrValue(a.pastMedicalHistory, blank)}
            </div>

            <div class="acb-inline-field">
              <strong>Uso de Medicamentos:</strong>
              ${renderLineOrValue(a.medications, blank)}
            </div>
          </div>
        </section>

        <!-- 3. EXAME FÍSICO (AVALIAÇÃO OBJETIVA) -->
        <section class="acb-box">
          <div class="acb-box__title">3. Exame Físico (Avaliação Objetiva)</div>
          <div class="acb-box__pad">
            <div class="acb-checks-row">
              <strong>Inspeção:</strong>
              ${renderCheckOption('Edema', inspectionSet.has('edema'))}
              ${renderCheckOption('Hematoma', inspectionSet.has('hematoma'))}
              ${renderCheckOption('Cicatrizes', inspectionSet.has('cicatrizes'))}
              ${renderCheckOption('Deformidades', inspectionSet.has('deformidades'))}
              ${renderCheckOption('Hipertrofia/Hipotrofia', inspectionSet.has('hipotrofia'))}
            </div>
            <div class="acb-inline-field">
              <span class="acb-semi">Obs. Inspeção:</span>
              ${renderLineOrValue(a.inspectionNotes, blank)}
            </div>

            <div class="acb-inline-field">
              <strong>Palpação <span class="acb-hint">(Pontos dolorosos, temperatura, tônus muscular)</span>:</strong>
              ${renderLineOrValue(a.palpation, blank)}
            </div>

            <div>
              <p class="acb-table-title">
                Amplitude de Movimento (ADM):&nbsp;&nbsp;
                ${renderCheckOption('Preservada', !blank && a.admStatus === 'preservada')}
                ${renderCheckOption('Reduzida', !blank && a.admStatus === 'reduzida')}
              </p>
              <table class="acb-table">
                <thead>
                  <tr>
                    <th style="width:30%">Articulação / Movimento</th>
                    <th style="width:16%;text-align:center">ADM Ativa</th>
                    <th style="width:16%;text-align:center">ADM Passiva</th>
                    <th style="width:38%">Observações (Dor, crepitação, etc.)</th>
                  </tr>
                </thead>
                <tbody>
                  ${Array.from({ length: totalAdmRows })
                    .map((_, idx) => {
                      const row = admRows[idx] || {};
                      return `
                        <tr>
                          <td>${escapeHtml(row.joint || '')}</td>
                          <td style="text-align:center">${escapeHtml(row.active || '')}</td>
                          <td style="text-align:center">${escapeHtml(row.passive || '')}</td>
                          <td>${escapeHtml(row.notes || '')}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>

            <div>
              <p class="acb-table-title">
                Avaliação da Força Muscular (Escala de Oxford 0-5):&nbsp;&nbsp;
                ${renderCheckOption('Preservada', !blank && a.strengthStatus === 'preservada')}
                ${renderCheckOption('Reduzida', !blank && a.strengthStatus === 'reduzida')}
              </p>
              <table class="acb-table">
                <thead>
                  <tr>
                    <th style="width:64%">Músculo / Grupo Muscular</th>
                    <th style="width:18%;text-align:center">Grau (D)</th>
                    <th style="width:18%;text-align:center">Grau (E)</th>
                  </tr>
                </thead>
                <tbody>
                  ${Array.from({ length: totalStrengthRows })
                    .map((_, idx) => {
                      const row = strengthRows[idx] || {};
                      return `
                        <tr>
                          <td>${escapeHtml(row.muscle || '')}</td>
                          <td style="text-align:center">${escapeHtml(row.right || '')}</td>
                          <td style="text-align:center">${escapeHtml(row.left || '')}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>

            <div class="acb-inline-field">
              <strong>Avaliação Postural / Marcha:</strong>
              ${renderLineOrValue(a.postureGait, blank)}
            </div>
          </div>
        </section>

        <!-- 4. DIAGNÓSTICO E PLANO DE TRATAMENTO -->
        <section class="acb-box">
          <div class="acb-box__title">4. Diagnóstico e Plano de Tratamento</div>
          <div class="acb-box__pad">
            <div class="acb-inline-field">
              <strong>Diagnóstico Fisioterapêutico:</strong>
              ${renderLineOrValue(physioDiag, blank)}
            </div>
            <p class="acb-semi" style="margin:2px 0;">Objetivos do Tratamento:</p>
            <div class="acb-inline-field acb-indent">
              <span class="acb-semi">Curto Prazo:</span>
              ${renderLineOrValue(shortGoals, blank)}
            </div>
            <div class="acb-inline-field acb-indent">
              <span class="acb-semi">Longo Prazo:</span>
              ${renderLineOrValue(longGoals, blank)}
            </div>
          </div>
        </section>
      </div>

      ${renderFooterSignature(profile, 'Assinatura e Carimbo do Fisioterapeuta', {
        includeSignatureAndStamp: includeSignature,
      })}
    </article>

    <!-- PÁGINA 2: TERMO DE ADESÃO E AUTORIZAÇÃO DE USO DE IMAGEM -->
    <article class="acb-sheet acb-page-break">
      <div class="acb-sheet__body">
        <header class="acb-term-header">
          ${renderAcbLogoBox()}
          <div class="acb-term-header__text">
            <p class="acb-header__org">ASSOCIAÇÃO COMUNIDADE BATISTA</p>
            <h2>Termo de Adesão às Normas de Atendimento e Autorização de Uso de Imagem</h2>
          </div>
        </header>

        <div class="acb-term-clauses">
          <p><strong>1. Planejamento Terapêutico:</strong> As terapias seguem o Projeto Terapêutico Singular (PTS), definido individualmente para cada paciente. O período de reabilitação é inicialmente estipulado em 10 sessões, podendo ser estendido ou encerrado mediante avaliação técnica e evolução do quadro clínico. A alta pode ocorrer a qualquer momento.</p>
          <p><strong>2. Agendamento e Dados Cadastrais:</strong> Os atendimentos ocorrem conforme a disponibilidade da agenda dos profissionais. É dever do paciente ou responsável manter os dados cadastrais, especialmente telefones de contato, sempre atualizados.</p>
          <div>
            <p><strong>3. Condições de Saúde e Higiene:</strong></p>
            <ul>
              <li>O paciente deve comparecer aos atendimentos em condições adequadas de higiene e alimentação.</li>
              <li>O uso de medicamentos deve ser comunicado ao profissional e mantido em dia.</li>
              <li>Pacientes com incontinência (esfincteriana ou urinária) devem utilizar fraldas ou coletores. O manejo inadequado (vazamentos durante a sessão) inviabiliza a continuidade do atendimento no dia.</li>
              <li>Pacientes com feridas abertas só serão atendidos com curativos devidamente realizados.</li>
            </ul>
          </div>
          <div>
            <p><strong>4. Pontualidade:</strong></p>
            <ul>
              <li>O horário agendado deve ser rigorosamente respeitado.</li>
              <li>Tolerância: Máximo de 10 minutos. O tempo de atraso será descontado da sessão.</li>
              <li>Cancelamento: Atrasos superiores a 10 minutos implicam no cancelamento do atendimento do dia, devido à inviabilidade técnica de execução das atividades.</li>
              <li>Suspensão: Atrasos recorrentes resultarão na suspensão dos atendimentos após avaliação da equipe.</li>
            </ul>
          </div>
          <div>
            <p><strong>5. Assiduidade e Faltas:</strong></p>
            <ul>
              <li>As faltas só serão justificadas mediante atestado médico do próprio paciente.</li>
              <li>Critérios de Desligamento por Faltas Injustificadas — Fisioterapia: 02 faltas consecutivas ou 03 alternadas.</li>
              <li>O retorno ao tratamento depende de reavaliação médica e disponibilidade de vaga, seguindo a ordem da fila de espera.</li>
              <li>Afastamentos temporários (ex: cirurgias) suspendem a vaga. O retorno depende de relatório médico e disponibilidade de agenda.</li>
            </ul>
          </div>
          <div>
            <p><strong>6. Acompanhantes e Responsáveis:</strong></p>
            <ul>
              <li>Terapia Infantil: A presença de responsáveis em sala é permitida nas três primeiras sessões para crianças menores de 3 anos (fase de adaptação). Para maiores dessa idade, a permanência em sala ocorre apenas mediante solicitação do terapeuta.</li>
              <li>Permanência na Instituição: A permanência de pais ou responsáveis legais nas dependências da instituição é obrigatória durante todo o atendimento. O profissional não assume a guarda do paciente após o término da sessão. A ausência do responsável ao final do horário compromete a agenda subsequente e a segurança do paciente. A reincidência nesta conduta gera suspensão do tratamento.</li>
              <li>É vedada a permanência de crianças que não estejam em atendimento nas áreas terapêuticas.</li>
            </ul>
          </div>
          <div>
            <p><strong>7. Conduta e Orientações:</strong></p>
            <ul>
              <li>Familiares e cuidadores devem seguir as orientações da equipe interdisciplinar. A recusa em seguir as condutas indicadas pode acarretar suspensão ou desligamento.</li>
              <li>Serão passíveis de desligamento casos de: desacato ou desrespeito à equipe, falta de colaboração, contrarreferência para outra unidade ou solicitação da família.</li>
            </ul>
          </div>
          <p><strong>8. Fluxo de Desligamento:</strong> O paciente desligado (por alta, desistência ou descumprimento das normas) deverá retornar à Unidade Básica de Saúde ou sistema de regulação para solicitar nova avaliação caso deseje retomar o tratamento futuramente.</p>
        </div>

        <p class="acb-term-sign-row">
          <strong>Assinatura do usuário:</strong> <span class="acb-inline-sign"></span>
        </p>

        <section class="acb-image-auth">
          <h3>Autorização de Uso de Imagem, Voz e Depoimento</h3>
          <p>
            Eu, ${
              guardianTerm
                ? '<span class="acb-inline-fill acb-inline-fill--lg"></span>'
                : `<strong class="acb-upper">${escapeHtml(patient.name)}</strong>`
            }, CPF ${
              guardianTerm
                ? '<span class="acb-inline-fill acb-inline-fill--md"></span>'
                : `<strong class="acb-mono">${escapeHtml(patient.cpf || '___________________')}</strong>`
            }, responsável por <strong class="acb-upper">${escapeHtml(patient.name)}</strong>, declaro estar ciente dos objetivos e AUTORIZO a equipe da Associação Comunidade Batista a realizar registros de fotos, filmagens e gravações de depoimentos necessários ao tratamento, sem ônus financeiros.
          </p>
          <p>Concedo o uso destas imagens e áudios para fins científicos e de estudo (artigos, aulas, congressos e publicações acadêmicas), em favor da Educação Continuada da equipe multiprofissional e a divulgação em redes sociais.</p>
          <p>Esta autorização respeita as diretrizes do Estatuto da Criança e do Adolescente (Lei N.º 8.069/1990), do Estatuto do Idoso (Lei N.º 10.741/2003) e da Lei Brasileira de Inclusão (Lei N.º 13.146/2015).</p>
        </section>
      </div>

      <footer class="acb-term-footer">
        <p>Goiânia, ______ de ____________________ de __________.</p>
        <p class="acb-term-sign-row">
          <strong>Assinatura do usuário:</strong> <span class="acb-inline-sign"></span>
        </p>
      </footer>
    </article>
  `;
}

/**
 * 2. Ficha de Evolução Fisioterapêutica - Ortopedia (Padrão ACB)
 */
export function buildEvolutionPrintHtml(patient, evolutions = [], profile) {
  const progress = computePatientProgress(patient, evolutions);
  const sortedAsc = [...evolutions].sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || ''))
  );

  return `
    <article class="acb-sheet">
      <div class="acb-sheet__body">
        ${renderAcbHeader(
          'FICHA DE EVOLUÇÃO FISIOTERAPÊUTICA - ORTOPEDIA',
          `Emitido em ${formatDateBr(new Date())}`
        )}

        ${renderPatientBoxCompact(patient)}

        <section class="acb-box">
          <div class="acb-box__title">Resumo de Evolução Clínica</div>
          <div class="acb-kpi-grid">
            <div class="acb-kpi">
              <span>Sessões Realizadas</span>
              <strong>${progress.sessionCount}</strong>
            </div>
            <div class="acb-kpi">
              <span>EVA Inicial</span>
              <strong>${progress.evaInitial !== null ? `${progress.evaInitial}/10` : '—'}</strong>
            </div>
            <div class="acb-kpi">
              <span>EVA Atual</span>
              <strong>${progress.evaFinal !== null ? `${progress.evaFinal}/10` : '—'}</strong>
            </div>
            <div class="acb-kpi">
              <span>Variação da Dor</span>
              <strong>${
                progress.evaDelta === null
                  ? '—'
                  : progress.evaDelta > 0
                  ? `-${progress.evaDelta} pts`
                  : progress.evaDelta < 0
                  ? `+${Math.abs(progress.evaDelta)} pts`
                  : 'Estável'
              }</strong>
            </div>
          </div>
        </section>

        <section class="acb-box">
          <div class="acb-box__title">Registro Cronológico de Sessões</div>
          <div class="acb-box__pad">
            ${
              sortedAsc.length === 0
                ? '<p class="print-muted">Nenhuma sessão registrada até o momento.</p>'
                : `<table class="acb-table">
                    <thead>
                      <tr>
                        <th style="width:7%;text-align:center">#</th>
                        <th style="width:13%">Data</th>
                        <th style="width:8%;text-align:center">EVA</th>
                        <th style="width:72%">Evolução Clínica / Condutas Realizadas</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${sortedAsc
                        .map((evo, idx) => {
                          const text = evo.generatedText || generateEvolutionText(evo);
                          const evaVal =
                            evo.eva !== null && evo.eva !== undefined ? `${evo.eva}/10` : '—';
                          return `
                            <tr>
                              <td style="text-align:center"><strong>${idx + 1}</strong></td>
                              <td class="acb-mono">${escapeHtml(formatDateBr(evo.date))}</td>
                              <td style="text-align:center"><strong>${escapeHtml(evaVal)}</strong></td>
                              <td>${escapeHtml(text)}</td>
                            </tr>
                          `;
                        })
                        .join('')}
                    </tbody>
                  </table>`
            }
          </div>
        </section>
      </div>

      ${renderFooterSignature(profile, 'Assinatura e Carimbo do Fisioterapeuta')}
    </article>
  `;
}

/**
 * 3. Resumo de Alta Fisioterapêutica - Ortopedia (Padrão ACB)
 */
export function buildDischargePrintHtml(patient, evolutions = [], profile) {
  const d = patient.discharge || {};
  const progress = computePatientProgress(patient, evolutions);
  const reasons = mapIdsToLabels(d.reason ? [d.reason] : [], CATALOG.dischargeReasons);
  const functional = mapIdsToLabels(d.functionalStatus, CATALOG.functionalStatus);
  const guidance = mapIdsToLabels(d.homeGuidance, CATALOG.homeGuidance);
  const summaryText = generateDischargeText(d, progress);

  return `
    <article class="acb-sheet">
      <div class="acb-sheet__body">
        ${renderAcbHeader(
          'RESUMO DE ALTA FISIOTERAPÊUTICA - ORTOPEDIA',
          `Emitido em ${formatDateBr(new Date())}`
        )}

        ${renderPatientBoxCompact(patient)}

        <section class="acb-box">
          <div class="acb-box__title">Indicadores de Evolução</div>
          <div class="acb-kpi-grid">
            <div class="acb-kpi">
              <span>Sessões Realizadas</span>
              <strong>${progress.sessionCount}</strong>
            </div>
            <div class="acb-kpi">
              <span>EVA Inicial</span>
              <strong>${progress.evaInitial !== null ? `${progress.evaInitial}/10` : '—'}</strong>
            </div>
            <div class="acb-kpi">
              <span>EVA na Alta</span>
              <strong>${d.evaFinal !== null && d.evaFinal !== undefined ? `${d.evaFinal}/10` : '—'}</strong>
            </div>
            <div class="acb-kpi">
              <span>Data da Alta</span>
              <strong>${escapeHtml(formatDateBr(d.completedAt || new Date()))}</strong>
            </div>
          </div>
        </section>

        <section class="acb-box">
          <div class="acb-box__title">Conclusão Clínica e Encaminhamentos</div>
          <div class="acb-box__pad">
            <div class="print-field">
              <h3>Motivo da Alta</h3>
              ${renderBadgeRow(reasons)}
            </div>
            <div class="print-field">
              <h3>Condição Funcional na Alta</h3>
              ${renderBadgeRow(functional)}
            </div>
            <div class="print-field">
              <h3>Principais Condutas Utilizadas</h3>
              ${renderBadgeRow(progress.topProcedures)}
            </div>
            <div class="print-field">
              <h3>Orientações Pós-Alta ao Paciente</h3>
              ${renderBadgeRow(guidance)}
            </div>
            ${
              d.notes
                ? `<div class="print-field"><h3>Observações Finais</h3><p class="print-paragraph">${escapeHtml(d.notes)}</p></div>`
                : ''
            }
            <div class="print-field" style="margin-bottom:0;">
              <h3>Síntese de Alta</h3>
              <p class="print-paragraph">${escapeHtml(summaryText)}</p>
            </div>
          </div>
        </section>
      </div>

      ${renderFooterSignature(profile, 'Assinatura e Carimbo do Fisioterapeuta')}
    </article>
  `;
}

export function triggerPrintDocument(htmlContent, documentTitle) {
  const printArea = document.getElementById('print-area');
  if (!printArea) return;
  const previousTitle = document.title;
  printArea.innerHTML = htmlContent;
  document.title = documentTitle || previousTitle;
  window.print();
  window.setTimeout(() => {
    document.title = previousTitle;
  }, 500);
}
