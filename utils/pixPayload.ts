/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PixConfig {
  key: string;
  merchant: string;
  city: string;
  defaultMessage: string;
}

export const DEFAULT_PIX_CONFIG: PixConfig = {
  key: '2c14ae98-03f8-4ee2-977b-f92f45c0d7a4',
  merchant: 'NATAL LUZ DE PENEDO',
  city: 'SAO PAULO',
  defaultMessage: 'Apoio ao desenvolvedor',
};

export const PIX_PRESET_VALUES = [5, 10, 20, 50, 100] as const;

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function sanitizeAsciiUpper(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 $%*+\-./:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function crc16(payload: string): string {
  let c = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    c ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1;
    }
    c &= 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

export function buildPixPayload(options?: {
  amount?: number;
  message?: string;
  key?: string;
  merchant?: string;
  city?: string;
}): string {
  const key = (options?.key || DEFAULT_PIX_CONFIG.key).trim();
  const merchant = (sanitizeAsciiUpper(options?.merchant || DEFAULT_PIX_CONFIG.merchant) || 'DESENVOLVEDOR').slice(0, 25);
  const city = (sanitizeAsciiUpper(options?.city || DEFAULT_PIX_CONFIG.city) || 'SAO PAULO').slice(0, 15);

  let p = tlv('00', '01') + tlv('01', '11');
  let mi = tlv('00', 'br.gov.bcb.pix') + tlv('01', key);

  const userMsg = (options?.message || DEFAULT_PIX_CONFIG.defaultMessage).trim();
  const taggedMsg = userMsg ? `NLP- ${userMsg}` : 'NLP-';
  const cleanMsg = sanitizeAsciiUpper(taggedMsg);
  if (cleanMsg) {
    const maxMsgLen = Math.max(0, 99 - (mi.length + 4));
    const capped = cleanMsg.slice(0, maxMsgLen).trim();
    if (capped) {
      mi += tlv('02', capped);
    }
  }

  p += tlv('26', mi) + tlv('52', '0000') + tlv('53', '986');
  if (options?.amount && Number.isFinite(options.amount) && options.amount > 0) {
    p += tlv('54', options.amount.toFixed(2));
  }
  p += tlv('58', 'BR') + tlv('59', merchant) + tlv('60', city);
  p += tlv('62', tlv('05', '***'));

  const withCrcPrefix = p + '6304';
  return withCrcPrefix + crc16(withCrcPrefix);
}

export function parsePixTlv(payload: string): { tag: string; len: number; value: string }[] {
  const out: { tag: string; len: number; value: string }[] = [];
  let i = 0;
  while (i < payload.length) {
    if (i + 4 > payload.length) return [];
    const tag = payload.slice(i, i + 2);
    const lenRaw = payload.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenRaw)) return [];
    const len = Number(lenRaw);
    const value = payload.slice(i + 4, i + 4 + len);
    if (value.length !== len) return [];
    out.push({ tag, len, value });
    i += 4 + len;
  }
  return i === payload.length ? out : [];
}
