import forge from 'node-forge';

export interface ExtractedCertificate {
  certPem: string;
  keyPem: string;
  subject?: string;
  validFrom?: Date;
  validTo?: Date;
  issuer?: string;
}

/**
 * Extrae el certificado X.509 y la clave privada RSA en formato PEM
 * a partir de un archivo PKCS#12 (.pfx / .p12) y su contraseña.
 * Funciona de forma 100% nativa en JavaScript sin dependencias de OpenSSL del SO.
 */
export function extractFromPfx(
  pfxBuffer: Buffer | ArrayBuffer | string,
  password: string
): ExtractedCertificate {
  let pfxDer: string;
  if (typeof pfxBuffer === 'string') {
    const trimmed = pfxBuffer.trim();
    const isBase64 = /^[A-Za-z0-9+/=\s]+$/.test(trimmed) && trimmed.length % 4 === 0;
    pfxDer = isBase64 ? forge.util.decode64(trimmed) : pfxBuffer;
  } else if (typeof Buffer !== 'undefined' && Buffer.isBuffer(pfxBuffer)) {
    pfxDer = pfxBuffer.toString('binary');
  } else {
    const bytes = new Uint8Array(pfxBuffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    pfxDer = binary;
  }

  const p12Asn1 = forge.asn1.fromDer(pfxDer);
  const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);

  let certPem = '';
  let keyPem = '';
  let subject = '';
  let issuer = '';
  let validFrom: Date | undefined;
  let validTo: Date | undefined;

  for (const safeContent of p12.safeContents) {
    for (const safeBag of safeContent.safeBags) {
      if (safeBag.cert) {
        const certObj = safeBag.cert;
        certPem = forge.pki.certificateToPem(certObj);
        subject = certObj.subject.attributes
          .map((a: any) => `${a.name || a.shortName || 'attr'}=${a.value}`)
          .join(', ');
        issuer = certObj.issuer.attributes
          .map((a: any) => `${a.name || a.shortName || 'attr'}=${a.value}`)
          .join(', ');
        validFrom = certObj.validity.notBefore;
        validTo = certObj.validity.notAfter;
      }
      if (safeBag.key) {
        keyPem = forge.pki.privateKeyToPem(safeBag.key);
      }
    }
  }

  if (!certPem || !keyPem) {
    throw new Error('No se encontró el certificado digital o la clave privada en el archivo PFX proporcionado.');
  }

  return { certPem, keyPem, subject, validFrom, validTo, issuer };
}
