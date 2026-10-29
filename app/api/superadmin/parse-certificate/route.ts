import { NextResponse } from 'next/server';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';
import { extractFromPfx } from '@/lib/sunat/pfx-converter';

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const password = (formData.get('password') as string) || '';

    if (!file) {
      return NextResponse.json(
        { ok: false, error: 'Debe adjuntar un archivo de certificado digital (.pfx, .p12 o .pem).' },
        { status: 400 }
      );
    }

    const fileName = file.name.toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());

    // Si es .pfx o .p12
    if (fileName.endsWith('.pfx') || fileName.endsWith('.p12')) {
      if (!password) {
        return NextResponse.json(
          { ok: false, error: 'Se requiere la contraseña del certificado para extraer la clave privada.' },
          { status: 400 }
        );
      }

      try {
        const extracted = extractFromPfx(buffer, password);
        return NextResponse.json({
          ok: true,
          data: {
            certPem: extracted.certPem,
            keyPem: extracted.keyPem,
            subject: extracted.subject,
            issuer: extracted.issuer,
            validFrom: extracted.validFrom?.toISOString(),
            validTo: extracted.validTo?.toISOString(),
            fileName: file.name,
          },
        });
      } catch (pfxErr: any) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'No se pudo desbloquear el certificado PFX. Verifique que la contraseña sea correcta o que el archivo no esté corrupto: ' +
              (pfxErr?.message || pfxErr),
          },
          { status: 400 }
        );
      }
    }

    // Si es .pem o .crt (texto plano)
    const textContent = buffer.toString('utf-8');
    if (textContent.includes('BEGIN CERTIFICATE')) {
      return NextResponse.json({
        ok: true,
        data: {
          certPem: textContent,
          fileName: file.name,
        },
      });
    }

    if (textContent.includes('BEGIN PRIVATE KEY') || textContent.includes('BEGIN RSA PRIVATE KEY')) {
      return NextResponse.json({
        ok: true,
        data: {
          keyPem: textContent,
          fileName: file.name,
        },
      });
    }

    return NextResponse.json(
      {
        ok: false,
        error: 'Formato no reconocido. Se esperaba un archivo .pfx, .p12, .crt o .pem válido.',
      },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Error procesando certificado' }, { status: 500 });
  }
}
