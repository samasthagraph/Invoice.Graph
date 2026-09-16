import { NextResponse } from 'next/server';
import { sql, runAutoMigrations } from '@/lib/neon';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!sql) throw new Error('Database connection missing');
    await runAutoMigrations();
    const { id } = await params;

    // Check if company exists
    const check = await sql`SELECT id FROM company_settings WHERE id = ${id}`;
    if (check.length === 0) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    // Set all to false then set target to true
    await sql`UPDATE company_settings SET is_default = false`;
    const result = await sql`
      UPDATE company_settings SET is_default = true WHERE id = ${id} RETURNING *
    `;

    return NextResponse.json(result[0]);
  } catch (err: any) {
    console.error('API company set default error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
