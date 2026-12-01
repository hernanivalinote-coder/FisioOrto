/**
 * Google Apps Script para a planilha "Pacientes_FisioOrto" (ACB)
 *
 * COMO ATIVAR NA PLANILHA (1 única vez):
 * 1. Abra a planilha "Pacientes_FisioOrto" -> Extensões -> Apps Script.
 * 2. Apague o código padrão, cole TODO este arquivo e clique em Salvar.
 * 3. Pronto! O gatilho onEdit(e) já funciona automaticamente ao editar
 *    as colunas Status (I) ou Turno (J) na aba "Cadastro de Pacientes".
 */

const SHEET_CADASTRO = 'Cadastro de Pacientes';
const SHEET_MANHA = 'Agenda Manhã';
const SHEET_TARDE = 'Agenda Tarde';

const COL_NOME = 2;    // B
const COL_STATUS = 9;  // I
const COL_TURNO = 10;  // J
const COL_HORARIO = 13; // M

function onEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== SHEET_CADASTRO) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();
  if (row < 2) return;

  if (col !== COL_NOME && col !== COL_STATUS && col !== COL_TURNO) return;

  const nome = String(sheet.getRange(row, COL_NOME).getValue() || '').trim();
  const status = String(sheet.getRange(row, COL_STATUS).getValue() || '').trim();
  const turno = String(sheet.getRange(row, COL_TURNO).getValue() || '').trim();

  if (!nome) return;

  const ss = e.source;

  if (status === 'Finalizado' || status === 'Fila de espera') {
    removerPacienteDasAgendas(ss, nome);
    sheet.getRange(row, COL_HORARIO).setValue(status === 'Fila de espera' ? 'Fila de espera' : 'Finalizado');
    return;
  }

  if (status === 'Em atendimento' && (turno === 'Manhã' || turno === 'Tarde')) {
    const horarioAtual = String(sheet.getRange(row, COL_HORARIO).getValue() || '').trim();
    // Evita realocar se já estiver em uma das agendas no turno certo
    removerPacienteDasAgendas(ss, nome);
    const alocado = alocarPrimeiroHorarioLivre(ss, nome, turno);
    if (alocado) {
      sheet.getRange(row, COL_HORARIO).setValue(alocado);
    } else {
      sheet.getRange(row, COL_STATUS).setValue('Fila de espera');
      sheet.getRange(row, COL_HORARIO).setValue('Sem vaga (' + turno + ')');
      if (horarioAtual === '') {
        SpreadsheetApp.getActiveSpreadsheet().toast(
          'Todas as vagas de ' + turno + ' estão ocupadas. Paciente movido para Fila de espera.',
          'Agenda Lotada',
          6
        );
      }
    }
  }
}

function alocarPrimeiroHorarioLivre(ss, nome, turno) {
  const isManha = turno === 'Manhã';
  const agenda = ss.getSheetByName(isManha ? SHEET_MANHA : SHEET_TARDE);
  if (!agenda) return null;

  const firstVagaCol = isManha ? 2 : 3; // Manhã: B..F | Tarde: C..G
  const lastVagaCol = firstVagaCol + 4;
  const lastRow = agenda.getLastRow();

  for (let r = 3; r <= lastRow; r += 1) {
    const horario = String(agenda.getRange(r, 1).getValue() || '').trim();
    if (!horario) continue;
    const dias = isManha ? 'Seg a Sex' : String(agenda.getRange(r, 2).getValue() || '').trim();

    for (let c = firstVagaCol; c <= lastVagaCol; c += 1) {
      const cell = agenda.getRange(r, c);
      if (!String(cell.getValue() || '').trim()) {
        cell.setValue(nome);
        return turno + ' · ' + horario + (dias ? ' (' + dias + ')' : '');
      }
    }
  }
  return null;
}

function removerPacienteDasAgendas(ss, nome) {
  const target = nome.toLowerCase();
  const configs = [
    { name: SHEET_MANHA, firstCol: 2, lastCol: 6 },
    { name: SHEET_TARDE, firstCol: 3, lastCol: 7 },
  ];

  for (const cfg of configs) {
    const agenda = ss.getSheetByName(cfg.name);
    if (!agenda) continue;
    const lastRow = agenda.getLastRow();
    if (lastRow < 3) continue;
    const range = agenda.getRange(3, cfg.firstCol, lastRow - 2, 5);
    const values = range.getValues();
    let changed = false;
    for (let i = 0; i < values.length; i += 1) {
      for (let j = 0; j < values[i].length; j += 1) {
        if (String(values[i][j] || '').trim().toLowerCase() === target) {
          values[i][j] = '';
          changed = true;
        }
      }
    }
    if (changed) range.setValues(values);
  }
}
