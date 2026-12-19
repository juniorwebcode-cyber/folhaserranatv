import QRCode from 'qrcode';

function sanitizeAscii(input: string, maxLen: number): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s.\-/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizePixKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  // Strip formatting from CPF/CNPJ keys so every Brazilian bank app scans cleanly
  const onlyDigits = trimmed.replace(/\D/g, '');
  if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(trimmed)) return onlyDigits;
  if (/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(trimmed)) return onlyDigits;
  return trimmed;
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildPixBrCodePayload({
  pixKey,
  merchantName,
  merchantCity = 'IRACEMA',
  amount,
  txid = 'FOLHASERRANA',
}: {
  pixKey: string;
  merchantName: string;
  merchantCity?: string;
  amount?: number;
  txid?: string;
}): string {
  const cleanKey = normalizePixKey(pixKey);
  const gui = tlv('00', 'br.gov.bcb.pix');
  const keyTag = tlv('01', cleanKey);
  const merchantAccountInfo = tlv('26', `${gui}${keyTag}`);

  const cleanName =
    sanitizeAscii(merchantName || 'Francisco Bezerra Filho', 25).toUpperCase() ||
    'FRANCISCO BEZERRA FILHO';
  const cleanCity = sanitizeAscii(merchantCity || 'IRACEMA', 15).toUpperCase() || 'IRACEMA';
  const cleanTxid = sanitizeAscii(txid, 25).replace(/\s+/g, '') || '***';

  const parts = [
    tlv('00', '01'),
    merchantAccountInfo,
    tlv('52', '0000'),
    tlv('53', '986'),
  ];

  if (typeof amount === 'number' && Number.isFinite(amount) && amount > 0) {
    parts.push(tlv('54', amount.toFixed(2)));
  }

  parts.push(
    tlv('58', 'BR'),
    tlv('59', cleanName),
    tlv('60', cleanCity),
    tlv('62', tlv('05', cleanTxid)),
    '6304'
  );

  const raw = parts.join('');
  return `${raw}${crc16Ccitt(raw)}`;
}

export async function generatePixQrDataUrl(params: {
  pixKey: string;
  merchantName: string;
  merchantCity?: string;
  amount?: number;
  txid?: string;
}): Promise<{ payload: string; dataUrl: string }> {
  const payload = buildPixBrCodePayload(params);
  const dataUrl = await QRCode.toDataURL(payload, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0b3d2c',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
  return { payload, dataUrl };
}
