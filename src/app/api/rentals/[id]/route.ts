import { NextResponse } from 'next/server';
import { query } from '@/lib/mysql';

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    
    // 1. Fetch the existing rental record to get data before updating
    const existing = await query(`SELECT * FROM rental_records WHERE id = ?`, [id]);
    if (existing.length === 0) {
      return NextResponse.json({ error: 'Rental record not found' }, { status: 404 });
    }
    const record = existing[0];
    const { asset_id, status: oldStatus } = record;

    // 2. Merge existing data with updates
    const checkout_date = body.checkout_date !== undefined ? body.checkout_date : record.checkout_date;
    const expected_return_date = body.expected_return_date !== undefined ? body.expected_return_date : record.expected_return_date;
    const actual_return_date = body.actual_return_date !== undefined ? body.actual_return_date : record.actual_return_date;
    const rental_rate_at_checkout = body.rental_rate_at_checkout !== undefined ? Number(body.rental_rate_at_checkout) : record.rental_rate_at_checkout;
    const status = body.status !== undefined ? body.status : record.status;
    const notes = body.notes !== undefined ? body.notes : record.notes;
    const invoice_id = body.invoice_id !== undefined ? body.invoice_id : record.invoice_id;

    // 3. Update the record
    await query(
      `UPDATE rental_records 
       SET checkout_date = ?,
           expected_return_date = ?,
           actual_return_date = ?,
           rental_rate_at_checkout = ?,
           status = ?,
           notes = ?,
           invoice_id = ?
       WHERE id = ?`,
      [checkout_date, expected_return_date || null, actual_return_date || null, rental_rate_at_checkout, status, notes || null, invoice_id || null, id]
    );
    
    // 4. If checking in (actual_return_date provided and status changed to returned), set asset to available
    if (body.actual_return_date && body.status === 'returned' && oldStatus !== 'returned') {
      await query(`UPDATE assets SET status = 'available' WHERE id = ?`, [asset_id]);
    }

    const rows = await query(`SELECT * FROM rental_records WHERE id = ?`, [id]);
    return NextResponse.json(rows[0]);
  } catch (err: any) {
    console.error('API rentals PUT error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Fetch rental to know if we should free the asset
    const existing = await query(`SELECT asset_id, status FROM rental_records WHERE id = ?`, [id]);
    
    if (existing.length > 0) {
      const { asset_id, status } = existing[0];
      
      // Delete record
      await query(`DELETE FROM rental_records WHERE id = ?`, [id]);
      
      // If was rented, free the asset
      if (status === 'rented') {
        await query(`UPDATE assets SET status = 'available' WHERE id = ?`, [asset_id]);
      }
    }
    
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('API rentals DELETE error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
