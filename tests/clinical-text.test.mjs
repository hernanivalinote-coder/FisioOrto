import test from 'node:test';
import assert from 'node:assert/strict';

import {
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
} from '../public/js/clinical-text.js';

test('normalizeEmail e isValidEmail tratam endereços Gmail corretamente', () => {
  assert.equal(normalizeEmail('  HernaniValinote@GMAIL.com  '), 'hernanivalinote@gmail.com');
  assert.equal(isValidEmail('hernanivalinote@gmail.com'), true);
  assert.equal(isValidEmail('fisio.clinica@gmail.com'), true);
  assert.equal(isValidEmail('email-invalido'), false);
  assert.equal(isValidEmail(''), false);
});

test('formatCpf e formatCartaoSus formatam documentos brasileiros corretamente', () => {
  assert.equal(formatCpf('12345678901'), '123.456.789-01');
  assert.equal(formatCartaoSus('700001234567890'), '700 0012 3456 7890');
});

test('getEvaDescriptor classifica corretamente a escala EVA de 0 a 10', () => {
  assert.equal(getEvaDescriptor(0).label, 'Sem dor');
  assert.equal(getEvaDescriptor(2).label, 'Dor leve');
  assert.equal(getEvaDescriptor(5).label, 'Dor moderada');
  assert.equal(getEvaDescriptor(8).label, 'Dor intensa');
  assert.equal(getEvaDescriptor(null).label, 'Não informada');
});

test('generateAssessmentText monta síntese clínica ortopédica a partir dos ícones e campos ACB', () => {
  const text = generateAssessmentText({
    specialty: ['coluna_vertebral', 'membro_inferior'],
    bodyRegions: ['lombar', 'joelho_d'],
    chiefComplaint: 'Dor lombar crônica',
    evaInitial: 7,
    painTypes: ['continua', 'irradiada'],
    inspection: ['edema', 'hipotrofia'],
    symptoms: ['dor', 'rigidez'],
    physioDiagnosis: 'Disfunção biomecânica lombar',
    objectives: ['analgesia', 'ganho_adm'],
    notes: 'Piora ao sentar.',
  });

  assert.match(text, /Coluna Vertebral e Membro Inferior/);
  assert.match(text, /Lombar e Joelho Dir\./);
  assert.match(text, /QP: Dor lombar crônica\./);
  assert.match(text, /7\/10 \(Dor intensa\)/);
  assert.match(text, /contínua e irradiada/i);
  assert.match(text, /edema e hipertrofia\/hipotrofia/i);
  assert.match(text, /Disfunção biomecânica lombar/);
  assert.match(text, /Analgesia e Ganho de ADM/);
  assert.match(text, /Piora ao sentar\./);
});

test('generateEvolutionText sintetiza a sessão a partir dos cliques', () => {
  const text = generateEvolutionText({
    arrivalState: ['melhor', 'dor_leve'],
    eva: 3,
    procedures: ['terapia_manual', 'cinesioterapia', 'laserterapia', 'taping'],
    response: ['boa_tolerancia'],
    notes: 'Boa execução.',
  });

  assert.match(text, /refere melhora e dor leve/i);
  assert.match(text, /EVA do dia: 3\/10 \(Dor leve\)/);
  assert.match(text, /Terapia manual, Cinesioterapia, Laserterapia e Taping/);
  assert.match(text, /boa tolerância/i);
  assert.match(text, /Boa execução\./);
});

test('computePatientProgress e generateDischargeText calculam melhora EVA e condutas mais usadas', () => {
  const patient = {
    assessment: { evaInitial: 8, completedAt: '2026-10-01' },
    discharge: {
      completedAt: '2026-11-15',
      reason: 'alta_clinica',
      evaFinal: 1,
      functionalStatus: ['independente', 'sem_dor'],
      homeGuidance: ['exercicios_casa', 'ergonomia'],
    },
  };
  const evolutions = [
    { date: '2026-10-10', eva: 6, procedures: ['terapia_manual', 'alongamento'] },
    { date: '2026-10-20', eva: 3, procedures: ['fortalecimento', 'alongamento'] },
  ];

  const progress = computePatientProgress(patient, evolutions);
  assert.equal(progress.sessionCount, 2);
  assert.equal(progress.evaInitial, 8);
  assert.equal(progress.evaFinal, 1);
  assert.equal(progress.evaDelta, 7);
  assert.equal(progress.topProcedures[0], 'Alongamento / Mobilidade');
  assert.equal(progress.evaSeries.length, 4);

  const summary = generateDischargeText(patient.discharge, progress);
  assert.match(summary, /Alta clínica/);
  assert.match(summary, /Total de sessões realizadas: 2/);
  assert.match(summary, /de 8\/10 para 1\/10 \(redução de 7 pontos\)/);
  assert.match(summary, /Independente nas AVDs e Sem dor/);
});

test('escapeHtml protege contra injeção HTML e formatDateBr formata datas ISO', () => {
  assert.equal(escapeHtml('<script>"alert"</script>'), '&lt;script&gt;&quot;alert&quot;&lt;/script&gt;');
  assert.equal(formatDateBr('2026-11-27'), '27/11/2026');
  assert.equal(formatDateBr(''), '—');
});

import {
  normalizeSheetDateToIso,
  parseSheetRowsToPatients,
} from '../public/js/sheets-service.js';

test('parseSheetRowsToPatients converte linhas da planilha ACB com CPF, Cartão SUS e datas BR', () => {
  const rows = [
    ['Nome do Paciente', 'CPF', 'Cartão SUS', 'Data de Nascimento', 'Contato', 'Profissão', 'Patologia'],
    ['João da Silva', '12345678901', '700001234567890', '15/03/1980', '(62) 99999-1111', 'Pedreiro', 'Lombalgia'],
    ['', '', '', '', '', '', ''],
  ];

  const result = parseSheetRowsToPatients(rows);
  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'João da Silva');
  assert.equal(result[0].cpf, '123.456.789-01');
  assert.equal(result[0].cartaoSus, '700 0012 3456 7890');
  assert.equal(result[0].birthDate, '1980-03-15');
  assert.equal(result[0].phone, '(62) 99999-1111');
  assert.equal(result[0].profession, 'Pedreiro');
  assert.equal(result[0].diagnosis, 'Lombalgia');
  assert.equal(normalizeSheetDateToIso('2026-12-01'), '2026-12-01');
});

import { computeAutoSchedulePlan } from '../public/js/sheets-service.js';

test('computeAutoSchedulePlan aloca no primeiro horário livre e libera vaga ao finalizar', () => {
  const cadastroValues = [
    ['Data', 'Nome', 'Nasc', 'CPF', 'SUS', 'Tel', 'Prof', 'Diag', 'Status', 'Turno', 'Enc', 'Real', 'Horario'],
    ['', 'Paciente A', '', '', '', '', '', '', 'Em atendimento', 'Manhã', '10', '0', ''],
    ['', 'Paciente B', '', '', '', '', '', '', 'Finalizado', 'Manhã', '10', '10', 'Manhã · 07:00 - 07:30'],
    ['', 'Paciente C', '', '', '', '', '', '', 'Em atendimento', 'Tarde', '20', '0', ''],
  ];
  const manhaValues = [
    ['AGENDA MANHÃ'],
    ['Horário', 'Vaga 1', 'Vaga 2', 'Vaga 3', 'Vaga 4', 'Vaga 5'],
    ['07:00 - 07:30', 'Paciente B', '', '', '', ''],
  ];
  const tardeValues = [
    ['AGENDA TARDE'],
    ['Horário', 'Dias', 'Vaga 1', 'Vaga 2', 'Vaga 3', 'Vaga 4', 'Vaga 5'],
    ['15:00 - 15:30', 'Seg a Qui', '', '', '', '', ''],
  ];

  const plan = computeAutoSchedulePlan({ cadastroValues, manhaValues, tardeValues });
  assert.equal(plan.freedCount, 1);
  assert.equal(plan.allocatedCount, 2);
  assert.equal(plan.manhaVagas[0][0], 'Paciente A');
  assert.equal(plan.tardeVagas[0][0], 'Paciente C');
  assert.equal(plan.cadastroUpdates[0][4], 'Manhã · 07:00 - 07:30 (Seg a Sex)');
  assert.equal(plan.cadastroUpdates[1][4], 'Finalizado');
  assert.equal(plan.cadastroUpdates[2][4], 'Tarde · 15:00 - 15:30 (Seg a Qui)');
});
