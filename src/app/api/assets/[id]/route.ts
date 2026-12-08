import { NextResponse } from 'next/server';
import { query } from '@/lib/mysql';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const rows = await query(`SELECT * FROM assets WHERE id = ? OR slug = ?`, [id, id]);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API assets GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    // 1. Fetch the existing asset record to allow partial updates
    const existing = await query(`
      SELECT * FROM assets WHERE id = ?
    `, [id]);
    
    if (existing.length === 0) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    // 2. Merge existing data with updates
    const name = body.name !== undefined ? body.name : existing[0].name;
    const slug = body.slug !== undefined
      ? (body.slug ? body.slug.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-') : null)
      : existing[0].slug;
    const description = body.description !== undefined ? body.description : existing[0].description;
    const serial_number = body.serial_number !== undefined ? body.serial_number : existing[0].serial_number;
    const qr_code = body.qr_code !== undefined ? body.qr_code : existing[0].qr_code;
    const rental_rate = body.rental_rate !== undefined ? Number(body.rental_rate) : existing[0].rental_rate;
    const status = body.status !== undefined ? body.status : existing[0].status;

    // 3. Update the record
    await query(
      `UPDATE assets 
       SET name = ?,
           slug = ?,
           description = ?,
           serial_number = ?,
           qr_code = ?,
           rental_rate = ?,
           status = ?
       WHERE id = ?`,
      [name, slug, description, serial_number, qr_code, rental_rate, status, id]
    );
    
    const rows = await query(`SELECT * FROM assets WHERE id = ?`, [id]);
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API assets PUT error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await query(`DELETE FROM assets WHERE id = ?`, [id]);
    
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('API assets DELETE error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
