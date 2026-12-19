/**
 * Monta o código "Pix copia e cola" (BR Code estático), o mesmo texto que vai dentro do QR Code.
 * Segue o padrão EMV QRCPS do Banco Central: campos ID + tamanho (2 dígitos) + valor, terminando
 * pelo CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF).
 */

const GUI_PIX = 'br.gov.bcb.pix';

/** Campo EMV: identificador, tamanho com dois dígitos e valor. */
function field(id, value) {
  const length = String(value.length).padStart(2, '0');
  if (value.length > 99) throw new Error(`Campo ${id} longo demais para o Pix.`);
  return `${id}${length}${value}`;
}

/** Remove acentos e caracteres fora do ASCII aceito pelos aplicativos de banco. */
function ascii(text, max) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, max);
}

/** CRC16-CCITT-FALSE, em 4 dígitos hexadecimais maiúsculos. */
export function crc16(text) {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * @param {{ key: string, name: string, city: string, amount?: number, txid?: string, message?: string }} options
 *   key: chave Pix (e-mail, telefone, CPF/CNPJ ou aleatória); name até 25 letras; city até 15.
 * @returns {string} código "copia e cola"
 */
export function buildPixPayload({ key, name, city, amount, txid = '***', message }) {
  if (!key?.trim()) throw new Error('Informe a chave Pix.');
  const account = field('00', GUI_PIX) + field('01', key.trim()) + (message ? field('02', ascii(message, 60)) : '');
  const parts = [
    field('00', '01'),
    field('26', account),
    field('52', '0000'),
    field('53', '986'),
    amount ? field('54', amount.toFixed(2)) : '',
    field('58', 'BR'),
    field('59', ascii(name, 25) || 'N'),
    field('60', ascii(city, 15).toUpperCase() || 'BRASIL'),
    field('62', field('05', ascii(txid, 25) || '***')),
    '6304',
  ];
  const body = parts.join('');
  return body + crc16(body);
}
