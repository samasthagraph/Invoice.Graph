import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

export async function GET() {
  try {
    await runAutoMigrations();
    const assets = await query(`
      SELECT * FROM assets ORDER BY name ASC
    `);
    return NextResponse.json(assets);
  } catch (err: any) {
    console.error('API assets GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await runAutoMigrations();
    const body = await req.json();
    const id = crypto.randomUUID();
    const slug = body.slug ? body.slug.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-') : null;
    
    await query(
      `INSERT INTO assets (id, name, slug, description, serial_number, qr_code, rental_rate, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, body.name, slug, body.description || null, body.serial_number || null, body.qr_code || null, Number(body.rental_rate) || 0, body.status || 'available']
    );
    
    const rows = await query(`SELECT * FROM assets WHERE id = ?`, [id]);
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API assets POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
