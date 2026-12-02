/**
 * Configuração do seu projeto Firebase (Plano Gratuito Spark).
 *
 * COMO CONFIGURAR:
 * 1. Acesse https://console.firebase.google.com/ e abra seu projeto.
 * 2. Vá em Configurações do Projeto -> Seus aplicativos -> Web (</>).
 * 3. Copie os valores de firebaseConfig e substitua abaixo.
 *
 * Enquanto os valores abaixo estiverem como "COLE_AQUI...", a plataforma
 * abrirá automaticamente em Modo Demonstração Local (dados salvos no navegador)
 * para você testar todas as telas, ícones e PDFs sem configurar nada ainda.
 */
export const INITIAL_ADMIN_EMAIL = 'hernanivalinote@gmail.com';
export const INITIAL_ADMIN_PROFILE = {
  name: 'Hernani Camilo Valinote',
  crefito: 'CREFITO 19: 81686-F',
  specialtyTitle: 'Fisioterapeuta · Ortopedia',
};

export const FIREBASE_CONFIG = {
   apiKey: "AIzaSyBzaHIgiDWOuo5_OdfUrto4CCzK3_T4UhA",
  authDomain: "fisioorto-ef1a5.firebaseapp.com",
  projectId: "fisioorto-ef1a5",
  storageBucket: "fisioorto-ef1a5.firebasestorage.app",
  messagingSenderId: "645564071552",
  appId: "1:645564071552:web:d25ca1aeb28e2623d2b065"
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.projectId &&
      FIREBASE_CONFIG.authDomain &&
      !String(FIREBASE_CONFIG.apiKey).startsWith('COLE_AQUI') &&
      !String(FIREBASE_CONFIG.projectId).startsWith('COLE_AQUI')
  );
}

// Planilha "Pacientes_FisioOrto" criada na pasta ACB do Google Drive
export const PATIENTS_SHEET_CONFIG = {
  spreadsheetId: '1uJ20Qp3lEmIQsb3ArvnwdlYRkr7rjZidUxJ2h_qXRx8',
  range: "'Cadastro de Pacientes'!A1:M1000",
};

