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
    const rawSlug = body.slug && String(body.slug).trim()
      ? String(body.slug)
      : String(body.name || '');
    let slug: string | null = rawSlug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 10)
      .replace(/-+$/g, '') || null;
    const serialNumber = body.serial_number && String(body.serial_number).trim()
      ? String(body.serial_number).trim()
      : `AST-${Date.now().toString(36).toUpperCase()}-${id.slice(0, 4).toUpperCase()}`;
    
    try {
      await query(
        `INSERT INTO assets (id, name, slug, description, serial_number, qr_code, rental_rate, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, body.name, slug, body.description || null, serialNumber, body.qr_code || null, Number(body.rental_rate) || 0, body.status || 'available']
      );
    } catch (insertErr: any) {
      if (slug && (insertErr?.code === 'ER_DUP_ENTRY' || String(insertErr?.message).includes('Duplicate entry'))) {
        slug = `${slug}-${id.slice(0, 4)}`;
        await query(
          `INSERT INTO assets (id, name, slug, description, serial_number, qr_code, rental_rate, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, body.name, slug, body.description || null, serialNumber, body.qr_code || null, Number(body.rental_rate) || 0, body.status || 'available']
        );
      } else {
        throw insertErr;
      }
    }
    
    const rows = await query(`SELECT * FROM assets WHERE id = ?`, [id]);
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API assets POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
