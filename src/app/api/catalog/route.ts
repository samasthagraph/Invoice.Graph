import { NextResponse } from 'next/server';
import { query } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await query(`
      SELECT description, unit_price, tax_rate, discount_rate 
      FROM invoice_items 
      ORDER BY description
    `);
    
    const unique = new Map<string, any>();
    data.forEach((item: any) => {
      const desc = item.description?.trim();
      if (desc && !unique.has(desc)) {
        unique.set(desc, {
          description: desc,
          unit_price: Number(item.unit_price),
          tax_rate: Number(item.tax_rate),
          discount_rate: Number(item.discount_rate)
        });
      }
    });
    return NextResponse.json(Array.from(unique.values()));
  } catch (err: any) {
    console.error('API catalog GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
