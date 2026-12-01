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

/**
 * Lógica pura de alocação automática de pacientes nas agendas Manhã e Tarde.
 * - Remove das agendas quem está com Status "Finalizado" ou "Fila de espera".
 * - Aloca quem está "Em atendimento" com Turno "Manhã" ou "Tarde" no primeiro horário livre (5 vagas/horário).
 */
export function computeAutoSchedulePlan({ cadastroValues = [], manhaValues = [], tardeValues = [] }) {
  const cadastro = cadastroValues.map((r) => [...r]);
  const manha = manhaValues.map((r) => [...r]);
  const tarde = tardeValues.map((r) => [...r]);

  const COL_NOME = 1;    // B
  const COL_STATUS = 8;  // I
  const COL_TURNO = 9;   // J
  const COL_HORARIO = 12; // M

  const norm = (v) => String(v ?? '').trim();
  const normLower = (v) => norm(v).toLowerCase();

  // Mapeia status e turno desejados por nome
  const desiredByName = new Map();
  for (let i = 1; i < cadastro.length; i += 1) {
    const row = cadastro[i];
    const name = norm(row[COL_NOME]);
    if (!name) continue;
    desiredByName.set(normLower(name), {
      rowIndex: i,
      name,
      status: norm(row[COL_STATUS]),
      turno: norm(row[COL_TURNO]),
    });
  }

  let freedCount = 0;
  let allocatedCount = 0;
  let waitlistedCount = 0;

  const alreadyInShift = new Map(); // nameLower -> { shift, slotText }

  const cleanAgenda = (grid, shiftName, firstVagaCol) => {
    for (let r = 2; r < grid.length; r += 1) {
      const row = grid[r];
      const horario = norm(row[0]);
      if (!horario) continue;
      const dias = shiftName === 'Manhã' ? 'Seg a Sex' : norm(row[1]);
      for (let c = firstVagaCol; c < firstVagaCol + 5; c += 1) {
        const occupant = norm(row[c]);
        if (!occupant) continue;
        const info = desiredByName.get(normLower(occupant));
        const keep =
          info &&
          info.status === 'Em atendimento' &&
          info.turno === shiftName;
        if (!keep) {
          row[c] = '';
          freedCount += 1;
        } else {
          alreadyInShift.set(normLower(occupant), {
            shift: shiftName,
            slotText: `${shiftName} · ${horario}${dias ? ` (${dias})` : ''}`,
          });
        }
      }
    }
  };

  cleanAgenda(manha, 'Manhã', 1); // B..F
  cleanAgenda(tarde, 'Tarde', 2); // C..G

  const allocateInAgenda = (grid, shiftName, firstVagaCol, patientName) => {
    for (let r = 2; r < grid.length; r += 1) {
      const row = grid[r];
      const horario = norm(row[0]);
      if (!horario) continue;
      const dias = shiftName === 'Manhã' ? 'Seg a Sex' : norm(row[1]);
      for (let c = firstVagaCol; c < firstVagaCol + 5; c += 1) {
        while (row.length <= c) row.push('');
        if (!norm(row[c])) {
          row[c] = patientName;
          return `${shiftName} · ${horario}${dias ? ` (${dias})` : ''}`;
        }
      }
    }
    return null;
  };

  for (let i = 1; i < cadastro.length; i += 1) {
    const row = cadastro[i];
    const name = norm(row[COL_NOME]);
    if (!name) continue;
    while (row.length <= COL_HORARIO) row.push('');

    const status = norm(row[COL_STATUS]);
    const turno = norm(row[COL_TURNO]);

    if (status === 'Finalizado') {
      row[COL_HORARIO] = 'Finalizado';
      continue;
    }
    if (status === 'Fila de espera') {
      row[COL_HORARIO] = 'Fila de espera';
      continue;
    }
    if (status === 'Em atendimento' && (turno === 'Manhã' || turno === 'Tarde')) {
      const existing = alreadyInShift.get(normLower(name));
      if (existing) {
        row[COL_HORARIO] = existing.slotText;
        continue;
      }
      const isManha = turno === 'Manhã';
      const slot = allocateInAgenda(
        isManha ? manha : tarde,
        turno,
        isManha ? 1 : 2,
        name
      );
      if (slot) {
        row[COL_HORARIO] = slot;
        allocatedCount += 1;
      } else {
        row[COL_STATUS] = 'Fila de espera';
        row[COL_HORARIO] = `Sem vaga (${turno})`;
        waitlistedCount += 1;
      }
    }
  }

  // Extrai apenas os blocos editáveis (Cadastro I:M, Manhã B3:F11, Tarde C3:G9)
  const cadastroUpdates = cadastro.slice(1).map((r) => [
    norm(r[COL_STATUS]),
    norm(r[COL_TURNO]),
    norm(r[10]),
    norm(r[11]),
    norm(r[COL_HORARIO]),
  ]);

  const manhaVagas = manha.slice(2).map((r) => [1, 2, 3, 4, 5].map((c) => norm(r[c])));
  const tardeVagas = tarde.slice(2).map((r) => [2, 3, 4, 5, 6].map((c) => norm(r[c])));

  return {
    allocatedCount,
    freedCount,
    waitlistedCount,
    cadastroUpdates,
    manhaVagas,
    tardeVagas,
  };
}

export async function autoAllocateScheduleInGoogleSheet({ accessToken, spreadsheetId }) {
  if (!accessToken) {
    const err = new Error('Sessão Google sem permissão de edição da planilha.');
    err.code = 'SHEETS_NO_TOKEN';
    throw err;
  }

  const ranges = [
    "'Cadastro de Pacientes'!A1:M1000",
    "'Agenda Manhã'!A1:I15",
    "'Agenda Tarde'!A1:J15",
  ];
  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const getUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchGet?${query}`;

  const getRes = await fetch(getUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (getRes.status === 401) {
    const err = new Error('Token Google expirado.');
    err.code = 'SHEETS_TOKEN_EXPIRED';
    throw err;
  }
  if (!getRes.ok) {
    throw new Error(`Erro ao ler agendas da planilha (HTTP ${getRes.status}).`);
  }

  const getData = await getRes.json();
  const valueRanges = getData.valueRanges || [];
  const plan = computeAutoSchedulePlan({
    cadastroValues: valueRanges[0]?.values || [],
    manhaValues: valueRanges[1]?.values || [],
    tardeValues: valueRanges[2]?.values || [],
  });

  const dataToUpdate = [];
  if (plan.cadastroUpdates.length > 0) {
    dataToUpdate.push({
      range: `'Cadastro de Pacientes'!I2:M${1 + plan.cadastroUpdates.length}`,
      values: plan.cadastroUpdates,
    });
  }
  if (plan.manhaVagas.length > 0) {
    dataToUpdate.push({
      range: `'Agenda Manhã'!B3:F${2 + plan.manhaVagas.length}`,
      values: plan.manhaVagas,
    });
  }
  if (plan.tardeVagas.length > 0) {
    dataToUpdate.push({
      range: `'Agenda Tarde'!C3:G${2 + plan.tardeVagas.length}`,
      values: plan.tardeVagas,
    });
  }

  if (dataToUpdate.length > 0) {
    const postUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values:batchUpdate`;
    const postRes = await fetch(postUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: dataToUpdate,
      }),
    });
    if (postRes.status === 401) {
      const err = new Error('Token Google expirado.');
      err.code = 'SHEETS_TOKEN_EXPIRED';
      throw err;
    }
    if (postRes.status === 403) {
      throw new Error(
        'Sem permissão para gravar na planilha. Verifique se você está com acesso de Editor na planilha "Pacientes_FisioOrto" e autorize novamente.'
      );
    }
    if (!postRes.ok) {
      throw new Error(`Erro ao gravar horários na planilha (HTTP ${postRes.status}).`);
    }
  }

  return plan;
}

export async function updatePatientSessionsInGoogleSheet({
  accessToken,
  spreadsheetId,
  patient,
  sessionCount,
}) {
  if (!accessToken || !spreadsheetId || !patient?.name) return false;

  const range = "'Cadastro de Pacientes'!A1:M1000";
  const getUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}`;

  const getRes = await fetch(getUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!getRes.ok) return false;

  const data = await getRes.json();
  const values = data.values || [];
  if (values.length < 2) return false;

  const targetCpf = String(patient.cpf || '').replace(/\D/g, '');
  const targetName = String(patient.name || '').trim().toLowerCase();

  let matchRowNumber = -1;
  for (let i = 1; i < values.length; i += 1) {
    const row = values[i] || [];
    const rowName = String(row[1] || '').trim().toLowerCase();
    const rowCpf = String(row[3] || '').replace(/\D/g, '');
    if (targetCpf && rowCpf && (rowCpf === targetCpf || rowCpf.padStart(11, '0') === targetCpf.padStart(11, '0'))) {
      matchRowNumber = i + 1;
      break;
    }
    if (rowName && rowName === targetName) {
      matchRowNumber = i + 1;
      break;
    }
  }

  if (matchRowNumber === -1) return false;

  const putUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(`'Cadastro de Pacientes'!L${matchRowNumber}`)}?valueInputOption=USER_ENTERED`;

  const putRes = await fetch(putUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      values: [[Number(sessionCount) || 0]],
    }),
  });

  return putRes.ok;
}
