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

export const FIREBASE_CONFIG = {
  apiKey: 'COLE_AQUI_SUA_API_KEY',
  authDomain: 'COLE_AQUI_SEU_AUTH_DOMAIN',
  projectId: 'COLE_AQUI_SEU_PROJECT_ID',
  storageBucket: 'COLE_AQUI_SEU_STORAGE_BUCKET',
  messagingSenderId: 'COLE_AQUI_SEU_MESSAGING_SENDER_ID',
  appId: 'COLE_AQUI_SEU_APP_ID',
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
