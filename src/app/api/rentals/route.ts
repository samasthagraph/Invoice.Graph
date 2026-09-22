import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

function formatDate(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') return val.split('T')[0];
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val);
}

function formatIso(val: any): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

export async function GET() {
  try {
    await runAutoMigrations();
    
    const rows = await query(`
      SELECT 
        r.*,
        a.id as a_id,
        a.name as a_name,
        a.description as a_description,
        a.serial_number as a_serial_number,
        a.rental_rate as a_rental_rate,
        a.status as a_status,
        c.id as c_id,
        c.name as c_name,
        c.company_name as c_company_name,
        c.email as c_email,
        c.phone as c_phone,
        c.address as c_address,
        inv.id as inv_id,
        inv.document_number as inv_document_number,
        inv.status as inv_status,
        inv.grand_total as inv_grand_total
      FROM rental_records r
      JOIN assets a ON r.asset_id = a.id
      JOIN clients c ON r.client_id = c.id
      LEFT JOIN invoices inv ON r.invoice_id = inv.id
      ORDER BY r.created_at DESC
    `);
    
    const rentals = rows.map((row: any) => ({
      id: row.id,
      asset_id: row.asset_id,
      client_id: row.client_id,
      checkout_date: formatDate(row.checkout_date),
      expected_return_date: formatDate(row.expected_return_date),
      actual_return_date: formatDate(row.actual_return_date),
      rental_rate_at_checkout: Number(row.rental_rate_at_checkout),
      status: row.status,
      notes: row.notes,
      invoice_id: row.invoice_id,
      created_at: formatIso(row.created_at),
      asset: {
        id: row.a_id,
        name: row.a_name,
        description: row.a_description,
        serial_number: row.a_serial_number,
        rental_rate: Number(row.a_rental_rate),
        status: row.a_status
      },
      client: {
        id: row.c_id,
        name: row.c_name,
        company_name: row.c_company_name,
        email: row.c_email,
        phone: row.c_phone,
        address: row.c_address
      },
      invoice: row.inv_id ? {
        id: row.inv_id,
        document_number: row.inv_document_number,
        status: row.inv_status,
        grand_total: Number(row.inv_grand_total)
      } : null
    }));
    
    return NextResponse.json(rentals);
  } catch (err: any) {
    console.error('API rentals GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await runAutoMigrations();
    const body = await req.json();
    const id = crypto.randomUUID();
    
    // 1. Insert rental record
    await query(
      `INSERT INTO rental_records (id, asset_id, client_id, checkout_date, expected_return_date, rental_rate_at_checkout, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, 'rented', ?)`,
      [id, body.asset_id, body.client_id, body.checkout_date, body.expected_return_date || null, Number(body.rental_rate_at_checkout) || 0, body.notes || null]
    );
    
    // 2. Update asset status to rented
    await query(`UPDATE assets SET status = 'rented' WHERE id = ?`, [body.asset_id]);
    
    const rows = await query(`SELECT * FROM rental_records WHERE id = ?`, [id]);
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API rentals POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
