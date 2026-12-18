import { byId } from '../dom.js';

/** Botão "Instalar" no topo, visível só quando o navegador permite instalar o app. */
export class InstallButton {
  /** @param {import('../../infrastructure/platform/pwa.js').InstallPrompt} installPrompt */
  constructor(installPrompt, controller) {
    const button = byId('install-app');
    installPrompt.onChange((available) => (button.hidden = !available));
    button.addEventListener('click', async () => {
      const accepted = await installPrompt.prompt();
      if (accepted) controller.setStatus({ message: 'Revelador instalado. Ele abre pelo menu Iniciar, mesmo sem internet.' });
    });
  }
}
