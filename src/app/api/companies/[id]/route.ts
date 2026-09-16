import { NextResponse } from 'next/server';
import { sql, runAutoMigrations } from '@/lib/neon';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!sql) throw new Error('Database connection missing');
    await runAutoMigrations();
    const { id } = await params;

    const rows = await sql`
      SELECT * FROM company_settings WHERE id = ${id}
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    return NextResponse.json(rows[0]);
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
    if (!sql) throw new Error('Database connection missing');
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
      is_default
    } = body;

    if (!company_name?.trim()) {
      return NextResponse.json({ error: 'Company name is required' }, { status: 400 });
    }

    if (is_default) {
      // Unset previous defaults
      await sql`UPDATE company_settings SET is_default = false WHERE id != ${id}`;
    }

    const result = await sql`
      UPDATE company_settings
      SET
        company_name = ${company_name},
        company_email = ${company_email || null},
        company_phone = ${company_phone || null},
        company_address = ${company_address || null},
        tax_id = ${tax_id || null},
        logo_url = ${logo_url || null},
        bank_name = ${bank_name || null},
        bank_account_no = ${bank_account_no || null},
        bank_ifsc = ${bank_ifsc || null},
        account_holder = ${account_holder || null},
        bank_branch = ${bank_branch || null},
        gpay_number = ${gpay_number || null},
        default_terms_invoice = ${default_terms_invoice || null},
        default_terms_quotation = ${default_terms_quotation || null},
        is_default = ${Boolean(is_default)}
      WHERE id = ${id}
      RETURNING *
    `;

    if (result.length === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    return NextResponse.json(result[0]);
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
    if (!sql) throw new Error('Database connection missing');
    await runAutoMigrations();
    const { id } = await params;

    // Check count of companies
    const countRes = await sql`SELECT count(*)::int as count FROM company_settings`;
    const totalCount = countRes[0]?.count || 0;
    if (totalCount <= 1) {
      return NextResponse.json(
        { error: 'Cannot delete the only remaining company profile. You must have at least one company.' },
        { status: 400 }
      );
    }

    // Check if the company being deleted is the default
    const current = await sql`SELECT is_default FROM company_settings WHERE id = ${id}`;
    const wasDefault = current[0]?.is_default;

    await sql`DELETE FROM company_settings WHERE id = ${id}`;

    // If deleted company was default, assign another company as default
    if (wasDefault) {
      await sql`
        UPDATE company_settings 
        SET is_default = true 
        WHERE id = (SELECT id FROM company_settings ORDER BY created_at ASC LIMIT 1)
      `;
    }

    return NextResponse.json({ success: true, message: 'Company deleted successfully' });
  } catch (err: any) {
    console.error('API company DELETE error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
