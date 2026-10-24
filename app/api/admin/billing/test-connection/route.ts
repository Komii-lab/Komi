import { NextResponse } from 'next/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { isSafeRemoteUrl } from '@/lib/security/api-guard';

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const { provider, apiUrl, apiToken } = await req.json();

    if (!apiUrl || typeof apiUrl !== 'string' || !apiUrl.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Debe ingresar la URL / Ruta del API del PSE.',
        },
        { status: 400 }
      );
    }

    if (!apiToken || typeof apiToken !== 'string' || !apiToken.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Debe ingresar el Token de Autorización o API Key del PSE.',
        },
        { status: 400 }
      );
    }

    const cleanUrl = apiUrl.trim();
    const cleanToken = apiToken.trim();

    const safety = isSafeRemoteUrl(cleanUrl);
    if (!safety.safe) {
      return NextResponse.json(
        { success: false, error: safety.reason || 'La URL del API no está permitida.' },
        { status: 400 }
      );
    }

    // Validar formato básico de URL
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(cleanUrl);
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: 'La URL del API no tiene un formato válido (debe comenzar con https:// o http://).',
        },
        { status: 400 }
      );
    }

    const providerNames: Record<string, string> = {
      nubefact: 'NubeFact',
      apisperu: 'APIsPerú',
      facturactiva: 'Facturactiva',
      teburu: 'Teburu',
      custom: 'Servidor Propio / Custom',
    };
    const providerName = providerNames[provider] || provider || 'PSE';

    // Realizar un ping/test request con timeout corto
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        Authorization: provider === 'nubefact' ? `Token token="${cleanToken}"` : `Bearer ${cleanToken}`,
      };

      let res: Response;
      try {
        res = await fetch(parsedUrl.toString(), {
          method: 'GET',
          headers,
          redirect: 'manual',
          signal: controller.signal,
        });
      } catch {
        // Fallback probando POST
        res = await fetch(parsedUrl.toString(), {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'status_check' }),
          redirect: 'manual',
          signal: controller.signal,
        });
      }

      clearTimeout(timeoutId);

      // Si responde 401 o 403: la URL es correcta pero el token fue rechazado
      if (res.status === 401 || res.status === 403) {
        return NextResponse.json({
          success: false,
          error: `Error de autenticación con ${providerName} (HTTP ${res.status}): El Token o API Key ingresado fue rechazado por el PSE.`,
        });
      }

      // Si responde 2xx, 400 (Bad request de validación JSON) o 405 (Method not allowed), el servidor existe y responde
      if (res.status >= 200 && res.status < 500) {
        return NextResponse.json({
          success: true,
          message: `Conectado con éxito a ${providerName} (Servidor Activo - Código HTTP ${res.status})`,
        });
      }

      // Error 500+
      return NextResponse.json({
        success: false,
        error: `El servidor del PSE respondió con error ${res.status} (${res.statusText || 'Error en servidor PSE'}). Verifique la URL.`,
      });
    } catch (netErr: any) {
      clearTimeout(timeoutId);
      if (netErr.name === 'AbortError') {
        return NextResponse.json({
          success: false,
          error: `Tiempo de espera agotado al conectar con el servidor PSE (${cleanUrl}).`,
        });
      }
      return NextResponse.json({
        success: false,
        error: `No se pudo conectar a la URL del PSE (${netErr.message || 'Error de red'}). Verifique que el servicio esté accesible.`,
      });
    }
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: `Error en la prueba de conexión: ${err.message || 'Error interno'}`,
      },
      { status: 500 }
    );
  }
}
