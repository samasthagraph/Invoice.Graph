import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await runAutoMigrations();
    const clients = await query(`
      SELECT * FROM clients ORDER BY name ASC
    `);
    return NextResponse.json(clients);
  } catch (err: any) {
    console.error('API clients GET error:', err);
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
      `INSERT INTO clients (id, name, slug, company_name, email, phone, address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, body.name, slug, body.company_name || null, body.email || null, body.phone || null, body.address || null]
    );

    const rows = await query(`SELECT * FROM clients WHERE id = ?`, [id]);
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API clients POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
