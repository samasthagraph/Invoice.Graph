import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

function formatCompany(row: any) {
  if (!row) return null;
  return {
    ...row,
    is_default: Boolean(row.is_default)
  };
}

export async function GET() {
  try {
    await runAutoMigrations();

    const rows = await query(`
      SELECT * FROM company_settings 
      ORDER BY is_default DESC, company_name ASC, created_at ASC
    `);

    return NextResponse.json(rows.map(formatCompany));
  } catch (err: any) {
    console.error('API companies GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await runAutoMigrations();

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

    // Check existing count
    const existing = await query(`SELECT count(*) as count FROM company_settings`);
    const count = Number(existing[0]?.count || 0);
    const shouldBeDefault = count === 0 || Boolean(is_default);

    if (shouldBeDefault && count > 0) {
      // Unset previous defaults
      await query(`UPDATE company_settings SET is_default = FALSE`);
    }

    const id = crypto.randomUUID();

    await query(
      `INSERT INTO company_settings (
        id,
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
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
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
        shouldBeDefault ? 1 : 0,
        viewer_pin || null
      ]
    );

    const rows = await query(`SELECT * FROM company_settings WHERE id = ?`, [id]);
    return NextResponse.json(formatCompany(rows[0]), { status: 201 });
  } catch (err: any) {
    console.error('API companies POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
