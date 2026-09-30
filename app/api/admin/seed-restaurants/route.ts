import { NextResponse } from 'next/server';
import { runRestaurantSeed } from '@/lib/seed-restaurants';

export async function POST() {
  try {
    const data = await runRestaurantSeed();
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET() {
  return POST();
}
