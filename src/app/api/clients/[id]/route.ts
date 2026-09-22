import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;
    
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const rows = isUuid 
      ? await query(`SELECT * FROM clients WHERE id = ? OR slug = ?`, [id, id])
      : await query(`SELECT * FROM clients WHERE slug = ?`, [id]);
    
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }
    
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API client GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;
    const body = await req.json();
    const slug = body.slug ? body.slug.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-') : null;

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    
    if (isUuid) {
      await query(
        `UPDATE clients 
         SET name = ?, slug = ?, company_name = ?, email = ?, phone = ?, address = ?
         WHERE id = ?`,
        [body.name, slug, body.company_name || null, body.email || null, body.phone || null, body.address || null, id]
      );
    } else {
      await query(
        `UPDATE clients 
         SET name = ?, slug = ?, company_name = ?, email = ?, phone = ?, address = ?
         WHERE slug = ?`,
        [body.name, slug, body.company_name || null, body.email || null, body.phone || null, body.address || null, id]
      );
    }

    const rows = isUuid
      ? await query(`SELECT * FROM clients WHERE id = ?`, [id])
      : await query(`SELECT * FROM clients WHERE slug = ?`, [slug || id]);
    
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }
    
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API clients PUT error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;
    
    await query(`DELETE FROM clients WHERE id = ?`, [id]);
    
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('API clients DELETE error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
