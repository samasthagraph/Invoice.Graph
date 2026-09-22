import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await runAutoMigrations();

    // Check if any company has a viewer_pin set
    const rows = await query(`
      SELECT viewer_pin FROM company_settings 
      WHERE viewer_pin IS NOT NULL AND viewer_pin != '' 
      LIMIT 1
    `);

    const pinRequired = rows.length > 0 && Boolean(rows[0].viewer_pin);
    return NextResponse.json({ pinRequired });
  } catch (err: any) {
    console.error('Viewer auth GET error:', err);
    return NextResponse.json({ pinRequired: false });
  }
}

export async function POST(req: Request) {
  try {
    await runAutoMigrations();

    const { pin } = await req.json();

    const rows = await query(`
      SELECT viewer_pin FROM company_settings 
      WHERE viewer_pin IS NOT NULL AND viewer_pin != '' 
      LIMIT 1
    `);

    if (rows.length === 0 || !rows[0].viewer_pin) {
      // No pin set, open access
      return NextResponse.json({ success: true, authenticated: true });
    }

    const expectedPin = rows[0].viewer_pin.trim();
    const providedPin = (pin || '').toString().trim();

    if (expectedPin === providedPin) {
      return NextResponse.json({ success: true, authenticated: true });
    } else {
      return NextResponse.json({ success: false, error: 'Invalid PIN code' }, { status: 401 });
    }
  } catch (err: any) {
    console.error('Viewer auth POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
