/**
 * Funções puras de síntese clínica, métricas de evolução EVA e validação de Gmail.
 * Não dependem do DOM, permitindo testes automatizados diretos com Node.js.
 */
import { BODY_REGIONS, CATALOG, mapIdsToLabels } from './icons-catalog.js';

export function escapeHtml(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function normalizeEmail(email = '') {
  return String(email ?? '').trim().toLowerCase();
}

export function isValidEmail(email = '') {
  const normalized = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function getEvaDescriptor(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return { label: 'Não informada', level: 'none', color: '#64748B' };
  }
  const n = Number(score);
  if (n === 0) return { label: 'Sem dor', level: 'none', color: '#15803D' };
  if (n <= 3) return { label: 'Dor leve', level: 'mild', color: '#16A34A' };
  if (n <= 6) return { label: 'Dor moderada', level: 'moderate', color: '#D97706' };
  return { label: 'Dor intensa', level: 'severe', color: '#DC2626' };
}

export function formatListPt(items = []) {
  const clean = items.filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  return `${clean.slice(0, -1).join(', ')} e ${clean[clean.length - 1]}`;
}

export function formatCpf(value = '') {
  const digits = String(value ?? '').replace(/\D/g, '').slice(0, 11);
  if (digits.length !== 11) return String(value ?? '').trim();
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function formatCartaoSus(value = '') {
  const digits = String(value ?? '').replace(/\D/g, '').slice(0, 15);
  if (digits.length !== 15) return String(value ?? '').trim();
  return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7, 11)} ${digits.slice(11, 15)}`;
}

export function generateAssessmentText(assessment = {}) {
  const parts = [];
  const specs = mapIdsToLabels(assessment.specialty, CATALOG.specialties);
  const regions = mapIdsToLabels(assessment.bodyRegions, BODY_REGIONS);
  const painTypes = mapIdsToLabels(assessment.painTypes, CATALOG.painTypes);
  const inspection = mapIdsToLabels(assessment.inspection, CATALOG.inspectionFindings);
  const symptoms = mapIdsToLabels(assessment.symptoms, CATALOG.symptoms);
  const objectives = mapIdsToLabels(assessment.objectives, CATALOG.objectives);

  if (specs.length) {
    parts.push(`Área ortopédica: ${formatListPt(specs)}.`);
  }
  if (regions.length) {
    parts.push(`Regiões acometidas: ${formatListPt(regions)}.`);
  }
  if (assessment.chiefComplaint && assessment.chiefComplaint.trim()) {
    parts.push(`QP: ${assessment.chiefComplaint.trim()}.`);
  }
  if (assessment.evaInitial !== null && assessment.evaInitial !== undefined) {
    const eva = getEvaDescriptor(assessment.evaInitial);
    parts.push(`Dor atual (EVA): ${assessment.evaInitial}/10 (${eva.label}).`);
  }
  if (painTypes.length) {
    parts.push(`Característica da dor: ${formatListPt(painTypes).toLowerCase()}.`);
  }
  if (inspection.length) {
    parts.push(`Inspeção: ${formatListPt(inspection).toLowerCase()}.`);
  }
  if (assessment.admStatus) {
    const admLabel = mapIdsToLabels([assessment.admStatus], CATALOG.admStatus)[0];
    if (admLabel) parts.push(`ADM: ${admLabel.toLowerCase()}.`);
  }
  if (assessment.strengthStatus) {
    const strLabel = mapIdsToLabels([assessment.strengthStatus], CATALOG.strengthStatus)[0];
    if (strLabel) parts.push(`Força muscular: ${strLabel.toLowerCase()}.`);
  }
  if (symptoms.length) {
    parts.push(`Sinais e sintomas: ${formatListPt(symptoms)}.`);
  }
  if (assessment.physioDiagnosis && assessment.physioDiagnosis.trim()) {
    parts.push(`Diagnóstico fisioterapêutico: ${assessment.physioDiagnosis.trim()}.`);
  }
  if (objectives.length) {
    parts.push(`Objetivos terapêuticos: ${formatListPt(objectives)}.`);
  }
  if (assessment.notes && assessment.notes.trim()) {
    parts.push(`Observações: ${assessment.notes.trim()}`);
  }
  return parts.join(' ');
}

export function generateEvolutionText(evolution = {}) {
  const parts = [];
  const arrival = mapIdsToLabels(evolution.arrivalState, CATALOG.arrivalStates);
  const procedures = mapIdsToLabels(evolution.procedures, CATALOG.procedures);
  const responses = mapIdsToLabels(evolution.response, CATALOG.sessionResponses);

  if (arrival.length) {
    parts.push(`Na chegada: ${formatListPt(arrival).toLowerCase()}.`);
  }
  if (evolution.eva !== null && evolution.eva !== undefined) {
    const eva = getEvaDescriptor(evolution.eva);
    parts.push(`EVA do dia: ${evolution.eva}/10 (${eva.label}).`);
  }
  if (procedures.length) {
    parts.push(`Condutas realizadas: ${formatListPt(procedures)}.`);
  }
  if (responses.length) {
    parts.push(`Resposta à sessão: ${formatListPt(responses).toLowerCase()}.`);
  }
  if (evolution.notes && evolution.notes.trim()) {
    parts.push(`Observação: ${evolution.notes.trim()}`);
  }
  return parts.join(' ');
}

export function generateDischargeText(discharge = {}, metrics = {}) {
  const parts = [];
  const reasons = mapIdsToLabels(
    discharge.reason ? [discharge.reason] : [],
    CATALOG.dischargeReasons
  );
  const functional = mapIdsToLabels(discharge.functionalStatus, CATALOG.functionalStatus);
  const guidance = mapIdsToLabels(discharge.homeGuidance, CATALOG.homeGuidance);

  if (reasons.length) {
    parts.push(`Motivo da alta: ${reasons[0]}.`);
  }
  if (metrics.sessionCount) {
    parts.push(`Total de sessões realizadas: ${metrics.sessionCount}.`);
  }
  if (
    metrics.evaInitial !== null &&
    metrics.evaInitial !== undefined &&
    discharge.evaFinal !== null &&
    discharge.evaFinal !== undefined
  ) {
    const delta = Number(metrics.evaInitial) - Number(discharge.evaFinal);
    const trend =
      delta > 0
        ? `redução de ${delta} ponto${delta === 1 ? '' : 's'}`
        : delta < 0
        ? `aumento de ${Math.abs(delta)} ponto${Math.abs(delta) === 1 ? '' : 's'}`
        : 'mantida estável';
    parts.push(`Evolução da dor (EVA): de ${metrics.evaInitial}/10 para ${discharge.evaFinal}/10 (${trend}).`);
  } else if (discharge.evaFinal !== null && discharge.evaFinal !== undefined) {
    parts.push(`EVA na alta: ${discharge.evaFinal}/10.`);
  }
  if (functional.length) {
    parts.push(`Condição funcional na alta: ${formatListPt(functional)}.`);
  }
  if (guidance.length) {
    parts.push(`Orientações pós-alta: ${formatListPt(guidance)}.`);
  }
  if (discharge.notes && discharge.notes.trim()) {
    parts.push(`Observações finais: ${discharge.notes.trim()}`);
  }
  return parts.join(' ');
}

export function computePatientProgress(patient = {}, evolutions = []) {
  const evaInitial =
    patient?.assessment?.evaInitial !== undefined && patient?.assessment?.evaInitial !== null
      ? Number(patient.assessment.evaInitial)
      : null;

  const sortedAsc = [...evolutions].sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || ''))
  );

  const lastEvo = sortedAsc.length ? sortedAsc[sortedAsc.length - 1] : null;
  const evaFinal =
    patient?.discharge?.evaFinal !== undefined && patient?.discharge?.evaFinal !== null
      ? Number(patient.discharge.evaFinal)
      : lastEvo && lastEvo.eva !== undefined && lastEvo.eva !== null
      ? Number(lastEvo.eva)
      : evaInitial;

  const evaDelta =
    evaInitial !== null && evaFinal !== null ? evaInitial - evaFinal : null;

  const procCounts = new Map();
  for (const evo of evolutions) {
    for (const procId of evo.procedures || []) {
      procCounts.set(procId, (procCounts.get(procId) || 0) + 1);
    }
  }
  const topProcedureIds = [...procCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => id);

  const evaSeries = [];
  if (evaInitial !== null) {
    evaSeries.push({
      label: 'Aval.',
      eva: evaInitial,
      date: patient?.assessment?.completedAt || patient?.createdAt || '',
    });
  }
  sortedAsc.forEach((evo, idx) => {
    if (evo.eva !== undefined && evo.eva !== null) {
      evaSeries.push({
        label: `S${idx + 1}`,
        eva: Number(evo.eva),
        date: evo.date || '',
      });
    }
  });
  if (patient?.discharge?.evaFinal !== undefined && patient?.discharge?.evaFinal !== null) {
    evaSeries.push({
      label: 'Alta',
      eva: Number(patient.discharge.evaFinal),
      date: patient?.discharge?.completedAt || '',
    });
  }

  return {
    sessionCount: evolutions.length,
    evaInitial,
    evaFinal,
    evaDelta,
    topProcedures: mapIdsToLabels(topProcedureIds, CATALOG.procedures),
    evaSeries,
  };
}

export function formatDateBr(dateInput) {
  if (!dateInput) return '—';
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [y, m, d] = dateInput.split('-');
    return `${d}/${m}/${y}`;
  }
  const date =
    typeof dateInput?.toDate === 'function' ? dateInput.toDate() : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('pt-BR');
}

export function computeAge(birthDateStr) {
  if (!birthDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(birthDateStr)) return null;
  const [y, m, d] = birthDateStr.split('-').map(Number);
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
