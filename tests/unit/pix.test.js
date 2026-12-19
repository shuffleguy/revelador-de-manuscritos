import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPixPayload, crc16 } from '../../src/app/domain/donation/PixPayload.js';

test('gera o exemplo do manual do BR Code do Banco Central', () => {
  const code = buildPixPayload({ key: '123e4567-e12b-12d1-a456-426655440000', name: 'Fulano de Tal', city: 'BRASILIA' });
  assert.equal(code, '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D');
});

test('remove acentos, limita nome e cidade e fecha com CRC válido', () => {
  const code = buildPixPayload({ key: 'blog@exemplo.com', name: 'Lucas Vinícius de Oliveira Souza', city: 'Florianópolis' });
  assert.match(code, /5925Lucas Vinicius de Oliveir/);
  assert.match(code, /6013FLORIANOPOLIS/);
  assert.equal(code.slice(-4), crc16(code.slice(0, -4)));
});

test('exige a chave', () => {
  assert.throws(() => buildPixPayload({ key: ' ', name: 'A', city: 'B' }));
});
