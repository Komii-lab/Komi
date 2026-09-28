// lib/security/token.ts
import crypto from 'crypto';

export interface TokenPayload {
  uid: string;
  email: string;
  name: string;
  role: string;
  isSuperAdmin?: boolean;
  tenantId?: string;
  [key: string]: any;
}

interface StoredTokenData extends TokenPayload {
  iat: number;
  exp: number;
  jti: string; // Unique Token Identifier
}

// Master Secret para firma HMAC-SHA256
const DEFAULT_DEV_SECRET = 'komi-superadmin-jwt-secret-dev-360-security-key';

function getJwtSecret(): string {
  const secret = process.env.SUPERADMIN_JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('CRITICAL: SUPERADMIN_JWT_SECRET o AUTH_SECRET no esta definida. Configura la variable de entorno antes de firmar tokens.');
    }
    return DEFAULT_DEV_SECRET;
  }
  return secret;
}

/**
 * Codifica objeto o cadena a Base64URL (RFC 7515)
 */
function base64UrlEncode(input: string | Buffer): string {
  const base64 = Buffer.isBuffer(input) ? input.toString('base64') : Buffer.from(input).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decodifica Base64URL a Buffer
 */
function base64UrlDecode(input: string): Buffer {
  let base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64');
}

/**
 * Genera una firma criptográfica HMAC-SHA256 en Base64URL
 */
function signData(data: string, secret: string = getJwtSecret()): string {
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(data);
  return base64UrlEncode(hmac.digest());
}

/**
 * Genera un Token Criptográfico Firmado (JWT HMAC-SHA256)
 * @param payload Datos del usuario
 * @param expiresInSeconds Tiempo de expiración en segundos (por defecto 24 horas: 86400s)
 */
export function generateSecureToken(payload: TokenPayload, expiresInSeconds: number = 86400): string {
  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };

  const now = Math.floor(Date.now() / 1000);
  const tokenData: StoredTokenData = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
    jti: crypto.randomBytes(16).toString('hex'),
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(tokenData));
  const signatureInput = `${encodedHeader}.${encodedPayload}`;
  const signature = signData(signatureInput);

  return `${signatureInput}.${signature}`;
}

/**
 * Verifica y decodifica un Token Criptográfico
 * Retorna el payload si es válido y no ha expirado; de lo contrario null.
 */
export function verifySecureToken(token: string | null | undefined): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, signature] = parts;

  try {
    // 1. Verificar firma en tiempo constante (protección anti Timing Attacks)
    const signatureInput = `${encodedHeader}.${encodedPayload}`;
    const expectedSignature = signData(signatureInput);

    const signatureBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (signatureBuffer.length !== expectedBuffer.length) {
      return null;
    }

    if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
      return null; // Firma adulterada
    }

    // 2. Decodificar Payload
    const decodedPayloadStr = base64UrlDecode(encodedPayload).toString('utf8');
    const tokenData: StoredTokenData = JSON.parse(decodedPayloadStr);

    // 3. Verificar expiración
    const now = Math.floor(Date.now() / 1000);
    if (tokenData.exp && tokenData.exp < now) {
      return null; // Token expirado
    }

    return tokenData;
  } catch {
    return null;
  }
}

/**
 * Parámetros de seguridad recomendados para Cookies HttpOnly
 */
export const SECURE_COOKIE_OPTIONS = {
  httpOnly: true, // Inaccesible por JavaScript / XSS en el navegador
  secure: process.env.NODE_ENV === 'production', // Requiere HTTPS en producción
  sameSite: 'strict' as const, // Protección total anti-CSRF
  path: '/',
  maxAge: 60 * 60 * 24, // 24 horas
};
