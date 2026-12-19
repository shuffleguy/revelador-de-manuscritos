import qrcode from '../../../vendor/qrcode-generator.js';
import { buildPixPayload } from '../../domain/donation/PixPayload.js';
import { byId, h } from '../dom.js';

/**
 * Botão "Pague-me um café" e a janela com o QR Code Pix e o código "copia e cola".
 * Tudo é gerado no próprio aparelho: funciona sem internet e não envia nada a ninguém.
 */
export class DonationDialog {
  /** @param {{ pixKey: string, receiverName: string, city: string, internationalUrl?: string, preview?: boolean }} config */
  constructor(config, controller) {
    this.config = config;
    this.controller = controller;
    const button = byId('donate');
    this.dialog = /** @type {HTMLDialogElement} */ (byId('donate-dialog'));
    if (!config.pixKey && !config.internationalUrl) return;
    button.hidden = false;
    button.addEventListener('click', () => this.open());
    this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); });
  }

  open() {
    if (!this.dialog.firstChild) this.render();
    this.dialog.showModal();
  }

  render() {
    const { pixKey, receiverName, city, internationalUrl, preview } = this.config;
    const content = [
      h('button', { className: 'donate-close', 'aria-label': 'Fechar', onClick: () => this.dialog.close() }, '×'),
      h('h2', { id: 'donate-title' }, 'Pague-me um café'),
      h('p', {}, 'O ', h('em', {}, 'Revelio'), ' é gratuito e continua gratuito. Se ele ajudou na sua pesquisa, você pode apoiar o projeto com o valor que quiser.'),
      h('p', { className: 'donate-lead' }, 'Doação espontânea e opcional, sem nenhuma contrapartida.'),
      preview && h('div', { className: 'donate-preview' }, 'Em teste: confira o nome no app do banco antes de pagar'),
    ];
    const actions = h('div', { className: 'donate-actions' });
    if (pixKey) {
      const payload = buildPixPayload({ key: pixKey, name: receiverName, city, txid: 'REVELIO' });
      content.push(this.qr(payload), h('div', { className: 'donate-key' }, `Chave Pix: ${pixKey}`));
      actions.append(h('button', { className: 'button primary', onClick: (e) => this.copy(payload, e.currentTarget) }, 'Copiar Pix copia e cola'));
    }
    if (internationalUrl) {
      actions.append(h('a', { className: 'button', href: internationalUrl, target: '_blank', rel: 'noopener' }, 'De fora do Brasil? Apoie aqui'));
    }
    this.dialog.append(...content.filter(Boolean), actions, this.notice());
  }

  /** Aviso sobre a natureza da doação, sempre visível antes de doar. */
  notice() {
    const { receiverLegalName, contactUrl } = this.config;
    const contact = contactUrl
      ? ['Em caso de engano, ', h('a', { href: contactUrl, target: '_blank', rel: 'noopener' }, 'entre em contato pelo repositório do projeto'), '.']
      : ['Em caso de engano, entre em contato com o autor.'];
    return h('section', { className: 'donate-notice', 'aria-label': 'Aviso sobre doações' },
      h('h3', {}, 'Aviso sobre doações'),
      h('ul', {},
        h('li', {}, 'A doação é voluntária, feita por livre iniciativa de quem doa, em qualquer valor. Ninguém é obrigado a doar para usar o aplicativo.'),
        h('li', {}, 'Não é pagamento nem compra: não dá direito a produto, serviço, suporte, prioridade, recurso adicional ou qualquer outra contrapartida. Todos os recursos continuam disponíveis para todos, doando ou não.'),
        h('li', {}, `O valor vai diretamente para a conta pessoal de ${receiverLegalName}, autor do aplicativo, que não é entidade beneficente. A doação não é dedutível do imposto de renda.`),
        h('li', {}, 'O aplicativo não coleta, não vê e não guarda nenhum dado de pagamento: a transferência acontece inteiramente no aplicativo do seu banco.'),
        h('li', {}, 'Confira o nome do recebedor e o valor antes de confirmar, porque o Pix é instantâneo. ', ...contact),
      ),
    );
  }

  /** Desenha o QR como SVG, nítido em qualquer tela e sem depender de rede. */
  qr(text) {
    const code = qrcode(0, 'M');
    code.addData(text);
    code.make();
    const n = code.getModuleCount();
    let path = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (code.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    svg.setAttribute('class', 'donate-qr');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR Code Pix');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const p = document.createElementNS(svg.namespaceURI, 'path');
    p.setAttribute('d', path);
    p.setAttribute('fill', '#000');
    svg.append(p);
    return svg;
  }

  async copy(text, button) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = h('textarea', {}, text);
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    const label = button.textContent;
    button.textContent = 'Copiado! Cole no app do banco';
    setTimeout(() => (button.textContent = label), 2500);
  }
}
