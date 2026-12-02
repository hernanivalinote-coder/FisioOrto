/**
 * Camada de dados unificada:
 * - Modo Firebase (Produção): Firebase Auth (Google) + Cloud Firestore (Plano Spark, custo zero).
 * - Modo Demonstração Local: localStorage com pacientes de exemplo quando o firebaseConfig
 *   ainda não foi preenchido, permitindo testar toda a experiência imediatamente.
 */
import {
  FIREBASE_CONFIG,
  INITIAL_ADMIN_EMAIL,
  INITIAL_ADMIN_PROFILE,
  PATIENTS_SHEET_CONFIG,
  isFirebaseConfigured,
} from './firebase-config.js';
import {
  generateAssessmentText,
  generateEvolutionText,
  isValidEmail,
  normalizeEmail,
} from './clinical-text.js';
import {
  autoAllocateScheduleInGoogleSheet,
  fetchPatientsFromGoogleSheet,
  updatePatientSessionsInGoogleSheet,
} from './sheets-service.js';

const DEMO_STORAGE_KEY = 'fisioorto_demo_store_v1';
const GOOGLE_TOKEN_STORAGE_KEY = 'fisioorto_google_access_token';
const FIREBASE_CDN_VERSION = '11.0.2';

function createInitialDemoData() {
  const adminEmail = normalizeEmail(INITIAL_ADMIN_EMAIL);
  const demoUid = 'demo-admin-uid';
  const nowIso = new Date().toISOString();

  return {
    signedIn: false,
    currentUser: {
      uid: demoUid,
      email: adminEmail,
      displayName: INITIAL_ADMIN_PROFILE.name,
      photoURL: '',
    },
    authorizedUsers: [
      {
        email: adminEmail,
        name: INITIAL_ADMIN_PROFILE.name,
        crefito: INITIAL_ADMIN_PROFILE.crefito,
        specialtyTitle: INITIAL_ADMIN_PROFILE.specialtyTitle,
        showStamp: true,
        signatureDataUrl: '',
        stampDataUrl: '',
        role: 'admin',
        active: true,
        addedBy: adminEmail,
        createdAt: nowIso,
      },
      {
        email: 'fisio.exemplo@gmail.com',
        name: 'Dra. Camila Oliveira',
        crefito: 'CREFITO-3 245819-F',
        role: 'profissional',
        active: true,
        addedBy: adminEmail,
        createdAt: nowIso,
      },
    ],
    patients: [
      {
        id: 'pat-demo-1',
        ownerUid: demoUid,
        ownerEmail: adminEmail,
        name: 'Maria Aparecida Santos',
        cpf: '123.456.789-01',
        cartaoSus: '700 0012 3456 7890',
        birthDate: '1974-08-19',
        phone: '(62) 98765-4321',
        profession: 'Auxiliar Administrativa',
        diagnosis: 'Lombalgia mecânica crônica (M54.5)',
        status: 'em_acompanhamento',
        assessment: {
          completedAt: '2026-11-10',
          specialty: ['coluna_vertebral'],
          bodyRegions: ['lombar', 'quadril_d'],
          evaInitial: 7,
          evaWorst: 8,
          evaBest: 3,
          painLocation: 'Região lombar baixa (L4-L5) com irradiação discreta para glúteo direito',
          painTypes: ['continua', 'irradiada'],
          aggravatingFactors: 'Permanecer sentada > 40 min e flexão anterior do tronco',
          relievingFactors: 'Calor local e caminhadas leves',
          chiefComplaint: 'Dor lombar há 6 meses com piora ao ficar sentada no trabalho.',
          hma: 'Início insidioso após mudança de posto de trabalho, sem trauma agudo.',
          pastMedicalHistory: 'Hipertensão arterial controlada; nega cirurgias prévias.',
          medications: 'Losartana 50mg/dia; analgésico SOS.',
          inspection: ['hipotrofia'],
          inspectionNotes: 'Retificação da lordose lombar em ortostatismo.',
          palpation: 'Pontos gatilho em quadrado lombar bilateral e paravertebrais L4-S1.',
          admRows: [
            { joint: 'Flexão Lombar', active: '60°', passive: '70°', notes: 'Dor no final do arco' },
            { joint: 'Extensão Lombar', active: '20°', passive: '25°', notes: 'Sem irradiação' },
          ],
          strengthRows: [
            { muscle: 'Extensores de Quadril', right: '4', left: '4' },
            { muscle: 'Abdominais / Core', right: '3', left: '3' },
          ],
          postureGait: 'Anteriorização pélvica leve; marcha independente sem claudicação.',
          physioDiagnosis: 'Disfunção biomecânica lombar com déficit de estabilização segmentar.',
          shortTermGoals: 'Reduzir quadro álgico (EVA <= 3) e liberar miofascial paravertebral.',
          longTermGoals: 'Fortalecimento de core e retorno pleno às atividades laborais sem dor.',
          symptoms: ['dor', 'rigidez', 'limitacao_adm'],
          objectives: ['analgesia', 'ganho_adm', 'fortalecimento', 'reeducacao_postural'],
          notes: 'Piora ao permanecer sentada por períodos prolongados e ao levantar pela manhã.',
        },
        discharge: null,
        sessionCount: 3,
        lastEva: 3,
        createdAt: '2026-11-10T10:00:00.000Z',
        updatedAt: '2026-11-24T14:30:00.000Z',
      },
      {
        id: 'pat-demo-2',
        ownerUid: demoUid,
        ownerEmail: adminEmail,
        name: 'Carlos Eduardo Lima',
        cpf: '234.567.890-12',
        cartaoSus: '700 0098 7654 3210',
        birthDate: '1989-03-04',
        phone: '(62) 99123-7788',
        profession: 'Motorista',
        diagnosis: 'Pós-operatório LCA joelho direito',
        status: 'em_acompanhamento',
        assessment: {
          completedAt: '2026-11-18',
          specialty: ['membro_inferior', 'pos_operatorio', 'esportiva'],
          bodyRegions: ['joelho_d'],
          evaInitial: 5,
          evaWorst: 7,
          evaBest: 2,
          painLocation: 'Face anterior e medial do joelho direito',
          painTypes: ['pontada', 'pulsatil'],
          aggravatingFactors: 'Descarga de peso prolongada e flexão acima de 90°',
          relievingFactors: 'Crioterapia e elevação do membro',
          chiefComplaint: 'Limitação para dobrar o joelho e edema pós-cirúrgico.',
          hma: '3ª semana de pós-operatório de reconstrução de LCA com enxerto de flexores.',
          pastMedicalHistory: 'Nega comorbidades prévias.',
          medications: 'Nimesulida 100mg (concluído).',
          inspection: ['edema', 'cicatrizes', 'hipotrofia'],
          inspectionNotes: 'Cicatriz cirúrgica limpa, edema periarticular ++/4+.',
          palpation: 'Calor local discreto em interlinha medial; atrofia de quadríceps.',
          admRows: [
            { joint: 'Flexão Joelho D', active: '95°', passive: '105°', notes: 'Restrição por edema' },
            { joint: 'Extensão Joelho D', active: '-5°', passive: '0°', notes: 'Déficit terminal ativo' },
          ],
          strengthRows: [
            { muscle: 'Quadríceps', right: '3', left: '5' },
            { muscle: 'Isquiotibiais', right: '3', left: '5' },
          ],
          postureGait: 'Deambulando com muleta canadense contralateral em marcha de 3 pontos.',
          physioDiagnosis: 'Limitação de ADM e déficit de força de quadríceps em PO de LCA.',
          shortTermGoals: 'Extensão total (0°), controle de edema e flexão >= 115°.',
          longTermGoals: 'Ganho de força simétrica e retorno seguro à marcha e esporte.',
          symptoms: ['dor', 'edema', 'fraqueza', 'limitacao_adm'],
          objectives: ['analgesia', 'reducao_edema', 'ganho_adm', 'fortalecimento', 'estabilidade_articular'],
          notes: '3ª semana de pós-operatório, deambulando com muleta unilateral.',
        },
        discharge: null,
        sessionCount: 1,
        lastEva: 4,
        createdAt: '2026-11-18T09:00:00.000Z',
        updatedAt: '2026-11-22T11:00:00.000Z',
      },
      {
        id: 'pat-demo-3',
        ownerUid: demoUid,
        ownerEmail: adminEmail,
        name: 'Roberto Mendes Ferreira',
        cpf: '345.678.901-23',
        cartaoSus: '700 0045 6123 8900',
        birthDate: '1965-11-28',
        phone: '(62) 97744-2211',
        profession: 'Pintor',
        diagnosis: 'Síndrome do impacto do ombro esquerdo',
        status: 'alta',
        assessment: {
          completedAt: '2026-10-05',
          specialty: ['membro_superior'],
          bodyRegions: ['ombro_e', 'cervical'],
          evaInitial: 6,
          evaWorst: 8,
          evaBest: 2,
          painLocation: 'Região anterolateral do ombro esquerdo',
          painTypes: ['pontada', 'continua'],
          aggravatingFactors: 'Elevação do braço acima de 90° e deitar sobre o lado esquerdo',
          relievingFactors: 'Repouso articular',
          chiefComplaint: 'Dor no ombro esquerdo para trabalhar com braço elevado.',
          hma: 'Dor progressiva há 4 meses relacionada à atividade laboral repetitiva.',
          pastMedicalHistory: 'Nega cirurgias prévias.',
          medications: 'Nenhuma contínua.',
          inspection: ['hipotrofia'],
          inspectionNotes: 'Discreta discinese escapular à esquerda.',
          palpation: 'Sensibilidade em tubérculo maior e tendão do supraespinal.',
          admRows: [
            { joint: 'Elevação Ombro E', active: '110°', passive: '150°', notes: 'Arco doloroso 70-110°' },
          ],
          strengthRows: [
            { muscle: 'Supraespinal / Rotadores', right: '5', left: '4-' },
          ],
          postureGait: 'Protusão de ombros bilateral.',
          physioDiagnosis: 'Síndrome do impacto subacromial com discinese escapular.',
          shortTermGoals: 'Analgesia e restauração da cinemática escapulotorácica.',
          longTermGoals: 'ADM completa indolor e retorno pleno ao trabalho.',
          symptoms: ['dor', 'limitacao_adm', 'fraqueza'],
          objectives: ['analgesia', 'ganho_adm', 'fortalecimento', 'retorno_avds'],
          notes: 'Dor noturna e dificuldade para elevar o braço acima de 90°.',
        },
        discharge: {
          completedAt: '2026-11-15',
          reason: 'alta_clinica',
          evaFinal: 1,
          functionalStatus: ['independente', 'sem_dor', 'adm_funcional', 'retorno_atividades'],
          homeGuidance: ['exercicios_casa', 'ergonomia', 'atividade_fisica'],
          notes: 'ADM completa sem dor em elevação e rotação. Mantém série elástica em casa.',
        },
        sessionCount: 2,
        lastEva: 1,
        createdAt: '2026-10-05T08:30:00.000Z',
        updatedAt: '2026-11-15T16:00:00.000Z',
      },
    ],
    evolutions: {
      'pat-demo-1': [
        {
          id: 'evo-1',
          ownerUid: demoUid,
          date: '2026-11-12',
          arrivalState: ['igual', 'dor_moderada'],
          eva: 6,
          procedures: ['terapia_manual', 'alongamento', 'eletroterapia'],
          response: ['boa_tolerancia'],
          notes: 'Liberação paravertebral lombar + TENS 20 min.',
          createdAt: '2026-11-12T14:00:00.000Z',
        },
        {
          id: 'evo-2',
          ownerUid: demoUid,
          date: '2026-11-19',
          arrivalState: ['melhor', 'dor_moderada'],
          eva: 4,
          procedures: ['alongamento', 'core', 'fortalecimento', 'orientacoes'],
          response: ['boa_tolerancia', 'melhora_imediata'],
          notes: 'Iniciada ativação de transverso e ponte bilateral.',
          createdAt: '2026-11-19T14:00:00.000Z',
        },
        {
          id: 'evo-3',
          ownerUid: demoUid,
          date: '2026-11-24',
          arrivalState: ['melhor', 'dor_leve'],
          eva: 3,
          procedures: ['fortalecimento', 'core', 'terapia_manual', 'orientacoes'],
          response: ['melhora_imediata', 'boa_tolerancia'],
          notes: 'Boa evolução, refere conseguir ficar sentada sem desconforto.',
          createdAt: '2026-11-24T14:30:00.000Z',
        },
      ],
      'pat-demo-2': [
        {
          id: 'evo-4',
          ownerUid: demoUid,
          date: '2026-11-22',
          arrivalState: ['melhor', 'dor_leve', 'ortese'],
          eva: 4,
          procedures: ['mobilizacao_articular', 'fortalecimento', 'termoterapia'],
          response: ['boa_tolerancia'],
          notes: 'Flexão ativa atingiu 100°, redução importante do edema.',
          createdAt: '2026-11-22T11:00:00.000Z',
        },
      ],
      'pat-demo-3': [
        {
          id: 'evo-5',
          ownerUid: demoUid,
          date: '2026-10-20',
          arrivalState: ['melhor', 'dor_leve'],
          eva: 3,
          procedures: ['terapia_manual', 'mobilizacao_articular', 'fortalecimento'],
          response: ['boa_tolerancia', 'melhora_imediata'],
          notes: 'Ganho de elevação ativa para 150°.',
          createdAt: '2026-10-20T15:00:00.000Z',
        },
        {
          id: 'evo-6',
          ownerUid: demoUid,
          date: '2026-11-10',
          arrivalState: ['melhor', 'sem_dor'],
          eva: 1,
          procedures: ['fortalecimento', 'alongamento', 'orientacoes'],
          response: ['boa_tolerancia'],
          notes: 'Pronto para alta clínica na próxima sessão.',
          createdAt: '2026-11-10T15:00:00.000Z',
        },
      ],
    },
  };
}

class DemoDataService {
  constructor() {
    this.mode = 'demo';
    this.listeners = new Set();
    this.store = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.patients)) return parsed;
      }
    } catch {
      // Fallback para dados iniciais
    }
    const fresh = createInitialDemoData();
    this._save(fresh);
    return fresh;
  }

  _save(data = this.store) {
    this.store = data;
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
  }

  _emitAuth() {
    const authState = this._buildAuthState();
    for (const cb of this.listeners) cb(authState);
  }

  _buildAuthState() {
    if (!this.store.signedIn) {
      return { status: 'signed_out', user: null, profile: null };
    }
    const email = normalizeEmail(this.store.currentUser.email);
    const rootEmail = normalizeEmail(INITIAL_ADMIN_EMAIL);
    const record = this.store.authorizedUsers.find((u) => u.email === email);
    const isRoot = email === rootEmail;
    if (!isRoot && (!record || !record.active)) {
      return { status: 'unauthorized', user: this.store.currentUser, profile: null };
    }
    const profile = record || {
      email,
      name: this.store.currentUser.displayName || email,
      crefito: '',
      role: 'admin',
      active: true,
    };
    return {
      status: 'authorized',
      user: this.store.currentUser,
      profile: {
        ...profile,
        role: isRoot ? 'admin' : profile.role,
      },
    };
  }

  async init(onAuthChange) {
    this.listeners.add(onAuthChange);
    onAuthChange(this._buildAuthState());
    return () => this.listeners.delete(onAuthChange);
  }

  async signInWithGoogle() {
    this.store.signedIn = true;
    this._save();
    this._emitAuth();
  }

  async signOut() {
    this.store.signedIn = false;
    this._save();
    this._emitAuth();
  }

  async updateOwnProfile({
    name,
    crefito,
    specialtyTitle = 'Fisioterapeuta',
    showStamp = true,
    signatureDataUrl = '',
    stampDataUrl = '',
  }) {
    const email = normalizeEmail(this.store.currentUser.email);
    const record = this.store.authorizedUsers.find((u) => u.email === email);
    if (record) {
      record.name = name.trim();
      record.crefito = crefito.trim();
      record.specialtyTitle = (specialtyTitle || 'Fisioterapeuta').trim();
      record.showStamp = Boolean(showStamp);
      record.signatureDataUrl = signatureDataUrl || '';
      record.stampDataUrl = stampDataUrl || '';
    }
    this.store.currentUser.displayName = name.trim();
    this._save();
    this._emitAuth();
  }

  async listPatients() {
    const uid = this.store.currentUser.uid;
    return this.store.patients
      .filter((p) => p.ownerUid === uid)
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  async createPatient(data) {
    const now = new Date().toISOString();
    const patient = {
      id: `pat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ownerUid: this.store.currentUser.uid,
      ownerEmail: normalizeEmail(this.store.currentUser.email),
      name: data.name.trim(),
      cpf: (data.cpf || '').trim(),
      cartaoSus: (data.cartaoSus || '').trim(),
      birthDate: data.birthDate || '',
      phone: (data.phone || '').trim(),
      profession: (data.profession || '').trim(),
      diagnosis: (data.diagnosis || '').trim(),
      status: 'em_acompanhamento',
      assessment: null,
      discharge: null,
      sessionCount: 0,
      lastEva: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.patients.unshift(patient);
    this.store.evolutions[patient.id] = [];
    this._save();
    return patient;
  }

  async updatePatient(patientId, patch) {
    const idx = this.store.patients.findIndex((p) => p.id === patientId);
    if (idx === -1) throw new Error('Paciente não encontrado.');
    this.store.patients[idx] = {
      ...this.store.patients[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this._save();
    return this.store.patients[idx];
  }

  async deletePatient(patientId) {
    this.store.patients = this.store.patients.filter((p) => p.id !== patientId);
    delete this.store.evolutions[patientId];
    this._save();
  }

  async saveAssessment(patientId, assessment) {
    const payload = {
      ...assessment,
      generatedText: generateAssessmentText(assessment),
      completedAt: assessment.completedAt || new Date().toISOString().slice(0, 10),
    };
    const patient = this.store.patients.find((p) => p.id === patientId);
    const lastEva =
      patient?.lastEva !== null && patient?.lastEva !== undefined
        ? patient.lastEva
        : payload.evaInitial;
    return this.updatePatient(patientId, {
      assessment: payload,
      lastEva,
    });
  }

  async listEvolutions(patientId) {
    const list = this.store.evolutions[patientId] || [];
    return [...list].sort((a, b) => {
      const byDate = String(b.date || '').localeCompare(String(a.date || ''));
      if (byDate !== 0) return byDate;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  async addEvolution(patientId, evoData) {
    const now = new Date().toISOString();
    const record = {
      id: `evo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ownerUid: this.store.currentUser.uid,
      date: evoData.date,
      arrivalState: evoData.arrivalState || [],
      eva: evoData.eva !== undefined && evoData.eva !== null ? Number(evoData.eva) : null,
      procedures: evoData.procedures || [],
      response: evoData.response || [],
      notes: (evoData.notes || '').trim(),
      generatedText: generateEvolutionText(evoData),
      createdAt: now,
    };
    if (!this.store.evolutions[patientId]) this.store.evolutions[patientId] = [];
    this.store.evolutions[patientId].unshift(record);
    const allEvos = this.store.evolutions[patientId];
    await this.updatePatient(patientId, {
      sessionCount: allEvos.length,
      lastEva: record.eva,
    });
    return record;
  }

  async deleteEvolution(patientId, evolutionId) {
    const list = (this.store.evolutions[patientId] || []).filter((e) => e.id !== evolutionId);
    this.store.evolutions[patientId] = list;
    const latest = [...list].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
    const patient = this.store.patients.find((p) => p.id === patientId);
    await this.updatePatient(patientId, {
      sessionCount: list.length,
      lastEva: latest ? latest.eva : patient?.assessment?.evaInitial ?? null,
    });
  }

  async saveDischarge(patientId, discharge) {
    const payload = {
      ...discharge,
      completedAt: discharge.completedAt || new Date().toISOString().slice(0, 10),
    };
    return this.updatePatient(patientId, {
      status: 'alta',
      discharge: payload,
      lastEva: payload.evaFinal !== null && payload.evaFinal !== undefined ? payload.evaFinal : null,
    });
  }

  async reopenPatient(patientId) {
    return this.updatePatient(patientId, {
      status: 'em_acompanhamento',
    });
  }

  async listAuthorizedUsers() {
    return [...this.store.authorizedUsers].sort((a, b) => a.email.localeCompare(b.email));
  }

  async upsertAuthorizedUser({ email, name, crefito, role = 'profissional', active = true }) {
    const norm = normalizeEmail(email);
    if (!isValidEmail(norm)) throw new Error('Informe um endereço de e-mail válido.');
    const existing = this.store.authorizedUsers.find((u) => u.email === norm);
    if (existing) {
      existing.name = (name || existing.name || '').trim();
      existing.crefito = (crefito ?? existing.crefito ?? '').trim();
      existing.role = norm === normalizeEmail(INITIAL_ADMIN_EMAIL) ? 'admin' : role;
      existing.active = norm === normalizeEmail(INITIAL_ADMIN_EMAIL) ? true : Boolean(active);
    } else {
      this.store.authorizedUsers.push({
        email: norm,
        name: (name || '').trim(),
        crefito: (crefito || '').trim(),
        role,
        active: Boolean(active),
        addedBy: normalizeEmail(this.store.currentUser.email),
        createdAt: new Date().toISOString(),
      });
    }
    this._save();
  }

  async removeAuthorizedUser(email) {
    const norm = normalizeEmail(email);
    if (norm === normalizeEmail(INITIAL_ADMIN_EMAIL)) {
      throw new Error('O administrador principal não pode ser removido.');
    }
    this.store.authorizedUsers = this.store.authorizedUsers.filter((u) => u.email !== norm);
    this._save();
  }

  async fetchSheetPatients() {
    return [
      {
        rowNumber: 2,
        name: 'Ana Paula Rodrigues (Planilha ACB)',
        cpf: '456.789.012-34',
        cartaoSus: '700 1122 3344 5566',
        birthDate: '1982-04-12',
        phone: '(62) 99888-1122',
        profession: 'Costureira',
        diagnosis: 'Tendinopatia do manguito rotador D',
      },
      {
        rowNumber: 3,
        name: 'José Carlos Pereira (Planilha ACB)',
        cpf: '567.890.123-45',
        cartaoSus: '',
        birthDate: '',
        phone: '(62) 99777-3344',
        profession: '',
        diagnosis: 'Artrose de joelho bilateral (M17)',
      },
    ];
  }

  async importPatientsFromSheet(selectedRows = []) {
    const existingCpfs = new Set(
      this.store.patients.map((p) => String(p.cpf || '').replace(/\D/g, '')).filter(Boolean)
    );
    const existingNames = new Set(
      this.store.patients.map((p) => String(p.name || '').trim().toLowerCase())
    );
    let createdCount = 0;
    let skippedCount = 0;

    for (const row of selectedRows) {
      const cpfDigits = String(row.cpf || '').replace(/\D/g, '');
      const normName = String(row.name || '').trim().toLowerCase();
      if ((cpfDigits && existingCpfs.has(cpfDigits)) || (!cpfDigits && existingNames.has(normName))) {
        skippedCount += 1;
        continue;
      }
      await this.createPatient(row);
      if (cpfDigits) existingCpfs.add(cpfDigits);
      if (normName) existingNames.add(normName);
      createdCount += 1;
    }

    return { createdCount, skippedCount };
  }

  async autoAllocateSheetSchedule() {
    return { allocatedCount: 1, freedCount: 0, waitlistedCount: 0 };
  }
}

class FirebaseDataService {
  constructor() {
    this.mode = 'firebase';
    this.app = null;
    this.auth = null;
    this.db = null;
    this.fbAuth = null;
    this.fbStore = null;
    this.currentUser = null;
    this.googleAccessToken = null;
    try {
      this.googleAccessToken = sessionStorage.getItem(GOOGLE_TOKEN_STORAGE_KEY) || null;
    } catch {
      this.googleAccessToken = null;
    }
  }

  _setGoogleAccessToken(token) {
    this.googleAccessToken = token || null;
    try {
      if (token) sessionStorage.setItem(GOOGLE_TOKEN_STORAGE_KEY, token);
      else sessionStorage.removeItem(GOOGLE_TOKEN_STORAGE_KEY);
    } catch {
      // Ignore sessionStorage errors
    }
  }

  async _ensureSdk() {
    if (this.app) return;
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_CDN_VERSION}`;
    const [fbApp, fbAuth, fbStore] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`),
    ]);
    this.fbAuth = fbAuth;
    this.fbStore = fbStore;
    this.app = fbApp.initializeApp(FIREBASE_CONFIG);
    this.auth = fbAuth.getAuth(this.app);
    this.db = fbStore.getFirestore(this.app);
  }

  async init(onAuthChange) {
    await this._ensureSdk();
    const { onAuthStateChanged, getRedirectResult, GoogleAuthProvider } = this.fbAuth;
    const { doc, getDoc, setDoc, serverTimestamp } = this.fbStore;

    try {
      const redirectResult = await getRedirectResult(this.auth);
      if (redirectResult) {
        const cred = GoogleAuthProvider.credentialFromResult(redirectResult);
        if (cred?.accessToken) this._setGoogleAccessToken(cred.accessToken);
      }
    } catch {
      // Ignore redirect result errors
    }

    return onAuthStateChanged(this.auth, async (user) => {
      this.currentUser = user;
      if (!user) {
        this._setGoogleAccessToken(null);
        onAuthChange({ status: 'signed_out', user: null, profile: null });
        return;
      }

      const email = normalizeEmail(user.email);
      const rootEmail = normalizeEmail(INITIAL_ADMIN_EMAIL);
      const isRoot = email === rootEmail;

      try {
        const ref = doc(this.db, 'authorized_users', email);
        const snap = await getDoc(ref);

        if (!snap.exists()) {
          if (isRoot) {
            const rootProfile = {
              email,
              name: INITIAL_ADMIN_PROFILE.name,
              crefito: INITIAL_ADMIN_PROFILE.crefito,
              specialtyTitle: INITIAL_ADMIN_PROFILE.specialtyTitle,
              showStamp: true,
              signatureDataUrl: '',
              stampDataUrl: '',
              role: 'admin',
              active: true,
              addedBy: email,
              createdAt: serverTimestamp(),
            };
            await setDoc(ref, rootProfile);
            onAuthChange({
              status: 'authorized',
              user,
              profile: { ...rootProfile, createdAt: new Date().toISOString() },
            });
            return;
          }
          onAuthChange({ status: 'unauthorized', user, profile: null });
          return;
        }

        const data = snap.data();
        if (!isRoot && data.active !== true) {
          onAuthChange({ status: 'unauthorized', user, profile: null });
          return;
        }

        let resolvedName = data.name || user.displayName || email;
        let resolvedCrefito = data.crefito || '';
        let resolvedSpecialty = data.specialtyTitle || (isRoot ? INITIAL_ADMIN_PROFILE.specialtyTitle : 'Fisioterapeuta');

        // Garante que o perfil do administrador principal receba Nome e CREFITO configurados
        if (
          isRoot &&
          !data.profileCustomized &&
          (resolvedName !== INITIAL_ADMIN_PROFILE.name ||
            resolvedCrefito !== INITIAL_ADMIN_PROFILE.crefito)
        ) {
          resolvedName = INITIAL_ADMIN_PROFILE.name;
          resolvedCrefito = INITIAL_ADMIN_PROFILE.crefito;
          resolvedSpecialty = INITIAL_ADMIN_PROFILE.specialtyTitle;
          try {
            await this.fbStore.updateDoc(ref, {
              name: resolvedName,
              crefito: resolvedCrefito,
              specialtyTitle: resolvedSpecialty,
              showStamp: data.showStamp !== false,
            });
          } catch {
            // Mantém os dados em memória mesmo se falhar a atualização silenciosa
          }
        }

        onAuthChange({
          status: 'authorized',
          user,
          profile: {
            ...data,
            email,
            name: resolvedName,
            crefito: resolvedCrefito,
            specialtyTitle: resolvedSpecialty,
            showStamp: data.showStamp !== false,
            signatureDataUrl: data.signatureDataUrl || '',
            stampDataUrl: data.stampDataUrl || '',
            role: isRoot ? 'admin' : data.role || 'profissional',
          },
        });
      } catch (err) {
        console.error('Erro ao verificar autorização no Firestore:', err);
        onAuthChange({ status: 'error', user, profile: null, error: err });
      }
    });
  }

  hasGoogleSheetToken() {
    return Boolean(this.googleAccessToken);
  }

  async signInWithGoogle() {
    await this._ensureSdk();
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = this.fbAuth;
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/spreadsheets');
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const result = await signInWithPopup(this.auth, provider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (cred?.accessToken) this._setGoogleAccessToken(cred.accessToken);
    } catch (err) {
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(this.auth, provider);
      } else if (err?.code !== 'auth/popup-closed-by-user') {
        throw err;
      }
    }
  }

  async authorizeGoogleSheets() {
    await this._ensureSdk();
    const { GoogleAuthProvider, signInWithPopup } = this.fbAuth;
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/spreadsheets');
    if (this.currentUser?.email) {
      provider.setCustomParameters({ login_hint: this.currentUser.email });
    }
    const result = await signInWithPopup(this.auth, provider);
    const cred = GoogleAuthProvider.credentialFromResult(result);
    if (!cred?.accessToken) {
      throw new Error('Não foi possível obter permissão de acesso à planilha Google.');
    }
    this._setGoogleAccessToken(cred.accessToken);
    return cred.accessToken;
  }

  async fetchSheetPatients({ silent = false } = {}) {
    if (!this.googleAccessToken) {
      if (silent) return null;
      await this.authorizeGoogleSheets();
    }
    try {
      return await fetchPatientsFromGoogleSheet({
        accessToken: this.googleAccessToken,
        spreadsheetId: PATIENTS_SHEET_CONFIG.spreadsheetId,
        range: PATIENTS_SHEET_CONFIG.range,
      });
    } catch (err) {
      if (err?.code === 'SHEETS_TOKEN_EXPIRED' || err?.code === 'SHEETS_NO_TOKEN') {
        if (silent) return null;
        const token = await this.authorizeGoogleSheets();
        return fetchPatientsFromGoogleSheet({
          accessToken: token,
          spreadsheetId: PATIENTS_SHEET_CONFIG.spreadsheetId,
          range: PATIENTS_SHEET_CONFIG.range,
        });
      }
      if (silent) return null;
      throw err;
    }
  }

  async importPatientsFromSheet(selectedRows = []) {
    const existing = await this.listPatients();
    const existingCpfs = new Set(
      existing.map((p) => String(p.cpf || '').replace(/\D/g, '')).filter(Boolean)
    );
    const existingNames = new Set(
      existing.map((p) => String(p.name || '').trim().toLowerCase())
    );
    let createdCount = 0;
    let skippedCount = 0;

    for (const row of selectedRows) {
      const cpfDigits = String(row.cpf || '').replace(/\D/g, '');
      const normName = String(row.name || '').trim().toLowerCase();
      if ((cpfDigits && existingCpfs.has(cpfDigits)) || (!cpfDigits && existingNames.has(normName))) {
        skippedCount += 1;
        continue;
      }
      await this.createPatient(row);
      if (cpfDigits) existingCpfs.add(cpfDigits);
      if (normName) existingNames.add(normName);
      createdCount += 1;
    }

    return { createdCount, skippedCount };
  }

  async signOut() {
    await this._ensureSdk();
    this._setGoogleAccessToken(null);
    await this.fbAuth.signOut(this.auth);
  }

  async updateOwnProfile({
    name,
    crefito,
    specialtyTitle = 'Fisioterapeuta',
    showStamp = true,
    signatureDataUrl = '',
    stampDataUrl = '',
  }) {
    const email = normalizeEmail(this.currentUser.email);
    const { doc, updateDoc } = this.fbStore;
    await updateDoc(doc(this.db, 'authorized_users', email), {
      name: name.trim(),
      crefito: crefito.trim(),
      specialtyTitle: (specialtyTitle || 'Fisioterapeuta').trim(),
      showStamp: Boolean(showStamp),
      signatureDataUrl: signatureDataUrl || '',
      stampDataUrl: stampDataUrl || '',
      profileCustomized: true,
    });
  }

  async listPatients() {
    const { collection, getDocs, query, where } = this.fbStore;
    const q = query(
      collection(this.db, 'patients'),
      where('ownerUid', '==', this.currentUser.uid)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  async createPatient(data) {
    const { collection, addDoc } = this.fbStore;
    const now = new Date().toISOString();
    const payload = {
      ownerUid: this.currentUser.uid,
      ownerEmail: normalizeEmail(this.currentUser.email),
      name: data.name.trim(),
      cpf: (data.cpf || '').trim(),
      cartaoSus: (data.cartaoSus || '').trim(),
      birthDate: data.birthDate || '',
      phone: (data.phone || '').trim(),
      profession: (data.profession || '').trim(),
      diagnosis: (data.diagnosis || '').trim(),
      status: 'em_acompanhamento',
      assessment: null,
      discharge: null,
      sessionCount: 0,
      lastEva: null,
      createdAt: now,
      updatedAt: now,
    };
    const ref = await addDoc(collection(this.db, 'patients'), payload);
    return { id: ref.id, ...payload };
  }

  async updatePatient(patientId, patch) {
    const { doc, updateDoc, getDoc } = this.fbStore;
    const ref = doc(this.db, 'patients', patientId);
    await updateDoc(ref, {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    const snap = await getDoc(ref);
    return { id: snap.id, ...snap.data() };
  }

  async deletePatient(patientId) {
    const { doc, deleteDoc, collection, getDocs, query, where } = this.fbStore;
    const evoSnap = await getDocs(
      query(
        collection(this.db, 'patients', patientId, 'evolutions'),
        where('ownerUid', '==', this.currentUser.uid)
      )
    );
    for (const d of evoSnap.docs) {
      await deleteDoc(d.ref);
    }
    await deleteDoc(doc(this.db, 'patients', patientId));
  }

  async saveAssessment(patientId, assessment) {
    const payload = {
      ...assessment,
      generatedText: generateAssessmentText(assessment),
      completedAt: assessment.completedAt || new Date().toISOString().slice(0, 10),
    };
    return this.updatePatient(patientId, {
      assessment: payload,
      lastEva: payload.evaInitial,
    });
  }

  async listEvolutions(patientId) {
    const { collection, getDocs, query, where } = this.fbStore;
    const q = query(
      collection(this.db, 'patients', patientId, 'evolutions'),
      where('ownerUid', '==', this.currentUser.uid)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const byDate = String(b.date || '').localeCompare(String(a.date || ''));
        if (byDate !== 0) return byDate;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
  }

  async _trySyncSessionsToSheet(patient, sessionCount) {
    if (!this.googleAccessToken || !patient) return;
    try {
      await updatePatientSessionsInGoogleSheet({
        accessToken: this.googleAccessToken,
        spreadsheetId: PATIENTS_SHEET_CONFIG.spreadsheetId,
        patient,
        sessionCount,
      });
    } catch {
      // Falha silenciosa para não interromper o registro clínico no Firestore
    }
  }

  async addEvolution(patientId, evoData) {
    const { collection, addDoc } = this.fbStore;
    const now = new Date().toISOString();
    const record = {
      ownerUid: this.currentUser.uid,
      date: evoData.date,
      arrivalState: evoData.arrivalState || [],
      eva: evoData.eva !== undefined && evoData.eva !== null ? Number(evoData.eva) : null,
      procedures: evoData.procedures || [],
      response: evoData.response || [],
      notes: (evoData.notes || '').trim(),
      generatedText: generateEvolutionText(evoData),
      createdAt: now,
    };
    const ref = await addDoc(collection(this.db, 'patients', patientId, 'evolutions'), record);
    const allEvos = await this.listEvolutions(patientId);
    const updatedPatient = await this.updatePatient(patientId, {
      sessionCount: allEvos.length,
      lastEva: record.eva,
    });
    await this._trySyncSessionsToSheet(updatedPatient, allEvos.length);
    return { id: ref.id, ...record };
  }

  async deleteEvolution(patientId, evolutionId) {
    const { doc, deleteDoc } = this.fbStore;
    await deleteDoc(doc(this.db, 'patients', patientId, 'evolutions', evolutionId));
    const allEvos = await this.listEvolutions(patientId);
    const latest = allEvos[0];
    const updatedPatient = await this.updatePatient(patientId, {
      sessionCount: allEvos.length,
      lastEva: latest ? latest.eva : null,
    });
    await this._trySyncSessionsToSheet(updatedPatient, allEvos.length);
  }

  async saveDischarge(patientId, discharge) {
    const payload = {
      ...discharge,
      completedAt: discharge.completedAt || new Date().toISOString().slice(0, 10),
    };
    return this.updatePatient(patientId, {
      status: 'alta',
      discharge: payload,
      lastEva: payload.evaFinal !== null && payload.evaFinal !== undefined ? payload.evaFinal : null,
    });
  }

  async reopenPatient(patientId) {
    return this.updatePatient(patientId, {
      status: 'em_acompanhamento',
    });
  }

  async listAuthorizedUsers() {
    const { collection, getDocs } = this.fbStore;
    const snap = await getDocs(collection(this.db, 'authorized_users'));
    return snap.docs
      .map((d) => ({ email: d.id, ...d.data() }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  async upsertAuthorizedUser({ email, name, crefito, role = 'profissional', active = true }) {
    const norm = normalizeEmail(email);
    if (!isValidEmail(norm)) throw new Error('Informe um endereço de e-mail válido.');
    const rootEmail = normalizeEmail(INITIAL_ADMIN_EMAIL);
    const { doc, setDoc, serverTimestamp } = this.fbStore;
    await setDoc(
      doc(this.db, 'authorized_users', norm),
      {
        email: norm,
        name: (name || '').trim(),
        crefito: (crefito || '').trim(),
        role: norm === rootEmail ? 'admin' : role,
        active: norm === rootEmail ? true : Boolean(active),
        addedBy: normalizeEmail(this.currentUser.email),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  async removeAuthorizedUser(email) {
    const norm = normalizeEmail(email);
    if (norm === normalizeEmail(INITIAL_ADMIN_EMAIL)) {
      throw new Error('O administrador principal não pode ser removido.');
    }
    const { doc, deleteDoc } = this.fbStore;
    await deleteDoc(doc(this.db, 'authorized_users', norm));
  }
}

export function createDataService() {
  return isFirebaseConfigured() ? new FirebaseDataService() : new DemoDataService();
}
