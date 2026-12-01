/**
 * Integração com Google Sheets API v4 para puxar o cadastro de pacientes
 * da planilha oficial da ACB no Google Drive.
 */
import { formatCartaoSus, formatCpf } from './clinical-text.js';

function normalizeHeaderKey(header = '') {
  return String(header ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function normalizeSheetDateToIso(raw = '') {
  const val = String(raw ?? '').trim();
  if (!val) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const brMatch = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  return '';
}

export function parseSheetRowsToPatients(values = []) {
  if (!Array.isArray(values) || values.length < 2) return [];
  const rawHeaders = values[0] || [];
  const headers = rawHeaders.map(normalizeHeaderKey);

  const findCol = (candidates) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const idxEvalDate = findCol(['data da avaliacao', 'data avaliacao']);
  const idxName = findCol(['nome do paciente', 'nome']);
  const idxCpf = findCol(['cpf']);
  const idxSus = findCol(['cartao sus', 'cns', 'sus']);
  const idxBirth = findCol(['data de nascimento', 'nascimento', 'dt_nasc']);
  const idxPhone = findCol(['contato', 'telefone', 'whatsapp', 'celular']);
  const idxProfession = findCol(['profissao', 'ocupacao']);
  const idxDiag = findCol(['patologia', 'diagnostico', 'queixa']);
  const idxStatus = findCol(['status']);
  const idxTurno = findCol(['turno']);
  const idxSessEnc = findCol(['sessoes encaminhadas', 'encaminhadas']);
  const idxSessReal = findCol(['sessoes realizadas', 'realizadas']);
  const idxHorario = findCol(['horario agendado', 'horario']);

  if (idxName === -1) {
    throw new Error('Coluna "Nome do Paciente" não encontrada na planilha.');
  }

  const patients = [];
  for (let i = 1; i < values.length; i += 1) {
    const row = values[i] || [];
    const name = String(row[idxName] ?? '').trim();
    if (!name) continue;

    const rawEvalDate = idxEvalDate !== -1 ? String(row[idxEvalDate] ?? '').trim() : '';
    const rawCpf = idxCpf !== -1 ? String(row[idxCpf] ?? '').trim() : '';
    const rawSus = idxSus !== -1 ? String(row[idxSus] ?? '').trim() : '';
    const rawBirth = idxBirth !== -1 ? String(row[idxBirth] ?? '').trim() : '';
    const rawPhone = idxPhone !== -1 ? String(row[idxPhone] ?? '').trim() : '';
    const rawProf = idxProfession !== -1 ? String(row[idxProfession] ?? '').trim() : '';
    const rawDiag = idxDiag !== -1 ? String(row[idxDiag] ?? '').trim() : '';

    patients.push({
      rowNumber: i + 1,
      evaluationDate: normalizeSheetDateToIso(rawEvalDate),
      name,
      cpf: formatCpf(rawCpf),
      cartaoSus: formatCartaoSus(rawSus),
      birthDate: normalizeSheetDateToIso(rawBirth),
      phone: rawPhone,
      profession: rawProf,
      diagnosis: rawDiag,
      sheetStatus: idxStatus !== -1 ? String(row[idxStatus] ?? '').trim() : '',
      shift: idxTurno !== -1 ? String(row[idxTurno] ?? '').trim() : '',
      plannedSessions: idxSessEnc !== -1 ? String(row[idxSessEnc] ?? '').trim() : '',
      completedSessions: idxSessReal !== -1 ? String(row[idxSessReal] ?? '').trim() : '',
      scheduledSlot: idxHorario !== -1 ? String(row[idxHorario] ?? '').trim() : '',
    });
  }

  return patients;
}

export async function fetchPatientsFromGoogleSheet({ accessToken, spreadsheetId, range = 'A1:G1000' }) {
  if (!accessToken) {
    const err = new Error('Sessão Google sem permissão de leitura da planilha.');
    err.code = 'SHEETS_NO_TOKEN';
    throw err;
  }
  if (!spreadsheetId) {
    throw new Error('ID da planilha de pacientes não configurado.');
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    const err = new Error('Token Google expirado. Autorize novamente o acesso à planilha.');
    err.code = 'SHEETS_TOKEN_EXPIRED';
    throw err;
  }
  if (res.status === 403 || res.status === 404) {
    throw new Error(
      'Não foi possível acessar a planilha "Pacientes_FisioOrto". Verifique se ela está compartilhada no Google Drive com o seu Gmail e se a Google Sheets API está ativada no projeto.'
    );
  }
  if (!res.ok) {
    throw new Error(`Erro ao ler planilha do Google Sheets (HTTP ${res.status}).`);
  }

  const data = await res.json();
  return parseSheetRowsToPatients(data.values || []);
}
