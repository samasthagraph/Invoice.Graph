import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

function formatCompany(row: any) {
  if (!row) return null;
  return {
    ...row,
    is_default: Boolean(row.is_default)
  };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;

    const rows = await query(`
      SELECT * FROM company_settings WHERE id = ?
    `, [id]);

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    return NextResponse.json(formatCompany(rows[0]));
  } catch (err: any) {
    console.error('API company GET error:', err);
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

    const {
      company_name,
      company_email,
      company_phone,
      company_address,
      tax_id,
      logo_url,
      bank_name,
      bank_account_no,
      bank_ifsc,
      account_holder,
      bank_branch,
      gpay_number,
      default_terms_invoice,
      default_terms_quotation,
      is_default,
      viewer_pin
    } = body;

    if (!company_name?.trim()) {
      return NextResponse.json({ error: 'Company name is required' }, { status: 400 });
    }

    if (is_default) {
      // Unset previous defaults
      await query(`UPDATE company_settings SET is_default = FALSE WHERE id != ?`, [id]);
    }

    // Get current record to preserve viewer_pin if undefined
    const existing = await query(`SELECT * FROM company_settings WHERE id = ?`, [id]);
    if (existing.length === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    const currentPin = existing[0].viewer_pin;
    const finalPin = viewer_pin !== undefined ? (viewer_pin || null) : currentPin;

    await query(
      `UPDATE company_settings
       SET
         company_name = ?,
         company_email = ?,
         company_phone = ?,
         company_address = ?,
         tax_id = ?,
         logo_url = ?,
         bank_name = ?,
         bank_account_no = ?,
         bank_ifsc = ?,
         account_holder = ?,
         bank_branch = ?,
         gpay_number = ?,
         default_terms_invoice = ?,
         default_terms_quotation = ?,
         is_default = ?,
         viewer_pin = ?
       WHERE id = ?`,
      [
        company_name,
        company_email || null,
        company_phone || null,
        company_address || null,
        tax_id || null,
        logo_url || null,
        bank_name || null,
        bank_account_no || null,
        bank_ifsc || null,
        account_holder || null,
        bank_branch || null,
        gpay_number || null,
        default_terms_invoice || null,
        default_terms_quotation || null,
        Boolean(is_default) ? 1 : 0,
        finalPin,
        id
      ]
    );

    const rows = await query(`SELECT * FROM company_settings WHERE id = ?`, [id]);
    return NextResponse.json(formatCompany(rows[0]));
  } catch (err: any) {
    console.error('API company PUT error:', err);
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

    // Check count of companies
    const countRes = await query(`SELECT count(*) as count FROM company_settings`);
    const totalCount = Number(countRes[0]?.count || 0);
    if (totalCount <= 1) {
      return NextResponse.json(
        { error: 'Cannot delete the only remaining company profile. You must have at least one company.' },
        { status: 400 }
      );
    }

    // Check if the company being deleted is the default
    const current = await query(`SELECT is_default FROM company_settings WHERE id = ?`, [id]);
    const wasDefault = Boolean(current[0]?.is_default);

    await query(`DELETE FROM company_settings WHERE id = ?`, [id]);

    // If deleted company was default, assign another company as default
    if (wasDefault) {
      const remaining = await query(`SELECT id FROM company_settings ORDER BY created_at ASC LIMIT 1`);
      if (remaining.length > 0) {
        await query(`UPDATE company_settings SET is_default = TRUE WHERE id = ?`, [remaining[0].id]);
      }
    }

    return NextResponse.json({ success: true, message: 'Company deleted successfully' });
  } catch (err: any) {
    console.error('API company DELETE error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
