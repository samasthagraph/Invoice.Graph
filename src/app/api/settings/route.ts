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
      ORDER BY is_default DESC, created_at ASC 
      LIMIT 1
    `);
    
    if (rows.length === 0) {
      return NextResponse.json(null);
    }
    
    return NextResponse.json(formatCompany(rows[0]));
  } catch (err: any) {
    console.error('API settings GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await runAutoMigrations();
    const body = await req.json();
    
    const rows = await query(`
      SELECT id FROM company_settings 
      ORDER BY is_default DESC, created_at ASC 
      LIMIT 1
    `);
    
    let targetId: string;
    if (rows.length > 0) {
      targetId = rows[0].id;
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
           default_terms_quotation = ?
         WHERE id = ?`,
        [
          body.company_name,
          body.company_email || null,
          body.company_phone || null,
          body.company_address || null,
          body.tax_id || null,
          body.logo_url || null,
          body.bank_name || null,
          body.bank_account_no || null,
          body.bank_ifsc || null,
          body.account_holder || null,
          body.bank_branch || null,
          body.gpay_number || null,
          body.default_terms_invoice || null,
          body.default_terms_quotation || null,
          targetId
        ]
      );
    } else {
      targetId = crypto.randomUUID();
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
          is_default
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          targetId,
          body.company_name, 
          body.company_email || null, 
          body.company_phone || null, 
          body.company_address || null, 
          body.tax_id || null, 
          body.logo_url || null, 
          body.bank_name || null, 
          body.bank_account_no || null, 
          body.bank_ifsc || null,
          body.account_holder || null,
          body.bank_branch || null,
          body.gpay_number || null,
          body.default_terms_invoice || null,
          body.default_terms_quotation || null,
          1
        ]
      );
    }
    
    const updated = await query(`SELECT * FROM company_settings WHERE id = ?`, [targetId]);
    return NextResponse.json(formatCompany(updated[0]));
  } catch (err: any) {
    console.error('API settings POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
