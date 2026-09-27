import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/rate-limit';
import { generateSecureToken } from '@/lib/security/token';
import bcrypt from 'bcryptjs';

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, remaining } = rateLimit(`login:${ip}`, 5, 60000);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: `Demasiados intentos. Intenta en ${Math.ceil(remaining / 1000)} segundos` },
        { status: 429 }
      );
    }

    const { dni, email, password } = await req.json();
    const query = (dni || email || "").trim();
    if (!query) {
      return NextResponse.json({ ok: false, error: 'DNI o email requerido' });
    }
    if (!password) {
      return NextResponse.json({ ok: false, error: 'Contraseña requerida' });
    }

    const supabase = createAdminClient();

    let { data, error } = await supabase
      .from('admin_users')
      .select('id, email, name, dni, role, password_hash')
      .eq('dni', query)
      .eq('is_active', true)
      .maybeSingle();

    if (!data && !error) {
      const res = await supabase
        .from('admin_users')
        .select('id, email, name, dni, role, password_hash')
        .eq('email', query.toLowerCase())
        .eq('is_active', true)
        .maybeSingle();
      data = res.data;
      error = res.error;
    }

    if (!data && !error) {
      const res = await supabase
        .from('admin_users')
        .select('id, email, name, dni, role, password_hash')
        .eq('name', query)
        .eq('is_active', true)
        .maybeSingle();
      data = res.data;
      error = res.error;
    }

    if (error) {
      console.error('Error buscando usuario:', error);
      return NextResponse.json({ ok: false, error: 'Error de base de datos' });
    }

    if (!data) {
      return NextResponse.json({ ok: false, admin_exists: false, error: 'Usuario no encontrado' });
    }

    if (!data.password_hash) {
      return NextResponse.json({ ok: false, error: 'Usuario sin contraseña configurada' });
    }

    const valid = await bcrypt.compare(password, data.password_hash);
    if (!valid) {
      return NextResponse.json({ ok: false, error: 'Contraseña incorrecta' });
    }

    const isSuper = data.role === 'superadmin' || 
                    data.email?.toLowerCase() === 'marlonpecho264@gmail.com' || 
                    data.email?.toLowerCase() === 'superadmin@komi.app' ||
                    data.email?.toLowerCase() === 'mp@mp.com' ||
                    data.email?.toLowerCase() === 'mp@mpecho.com';

    const userRole = isSuper ? 'superadmin' : data.role;
    const secureToken = generateSecureToken({
      uid: data.id,
      email: data.email,
      name: data.name,
      role: userRole,
      isSuperAdmin: isSuper,
    }, 86400);

    const response = NextResponse.json({
      ok: true,
      admin: true,
      token: secureToken,
      user: { 
        uid: data.id, 
        email: data.email, 
        name: data.name, 
        dni: data.dni, 
        role: userRole,
        isSuperAdmin: isSuper,
      },
    });

    // Sesión de usuario firmada criptográficamente
    response.cookies.set('session', secureToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24, // 24 horas
    });

    // Token blindado de SuperAdmin (HttpOnly + SameSite Strict contra robo de sesión)
    if (isSuper) {
      response.cookies.set('superadmin_token', secureToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    }

    return response;
  } catch (err: any) {
    console.error('Error en login:', err);
    return NextResponse.json({ ok: false, error: err.message });
  }
}
