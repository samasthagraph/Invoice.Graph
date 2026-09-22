import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

function formatCompany(row: any) {
  if (!row) return null;
  return {
    ...row,
    is_default: Boolean(row.is_default)
  };
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;

    // Check if company exists
    const check = await query(`SELECT id FROM company_settings WHERE id = ?`, [id]);
    if (check.length === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    // Set all to false then set target to true
    await query(`UPDATE company_settings SET is_default = FALSE`);
    await query(`UPDATE company_settings SET is_default = TRUE WHERE id = ?`, [id]);

    const result = await query(`SELECT * FROM company_settings WHERE id = ?`, [id]);
    return NextResponse.json(formatCompany(result[0]));
  } catch (err: any) {
    console.error('API company set default error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
