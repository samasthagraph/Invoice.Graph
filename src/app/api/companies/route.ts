import { NextResponse } from 'next/server';
import { sql, runAutoMigrations } from '@/lib/neon';

export async function GET() {
  try {
    if (!sql) throw new Error('Database connection missing');
    await runAutoMigrations();

    const rows = await sql`
      SELECT * FROM company_settings 
      ORDER BY is_default DESC, company_name ASC, created_at ASC
    `;

    return NextResponse.json(rows);
  } catch (err: any) {
    console.error('API companies GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!sql) throw new Error('Database connection missing');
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
      is_default
    } = body;

    if (!company_name?.trim()) {
      return NextResponse.json({ error: 'Company name is required' }, { status: 400 });
    }

    // Check existing count
    const existing = await sql`SELECT count(*)::int as count FROM company_settings`;
    const count = existing[0]?.count || 0;
    const shouldBeDefault = count === 0 || Boolean(is_default);

    if (shouldBeDefault && count > 0) {
      // Unset previous defaults
      await sql`UPDATE company_settings SET is_default = false`;
    }

    const result = await sql`
      INSERT INTO company_settings (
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
      VALUES (
        ${company_name},
        ${company_email || null},
        ${company_phone || null},
        ${company_address || null},
        ${tax_id || null},
        ${logo_url || null},
        ${bank_name || null},
        ${bank_account_no || null},
        ${bank_ifsc || null},
        ${account_holder || null},
        ${bank_branch || null},
        ${gpay_number || null},
        ${default_terms_invoice || null},
        ${default_terms_quotation || null},
        ${shouldBeDefault}
      )
      RETURNING *
    `;

    return NextResponse.json(result[0], { status: 201 });
  } catch (err: any) {
    console.error('API companies POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
