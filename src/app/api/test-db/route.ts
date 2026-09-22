import { NextResponse } from 'next/server';
import { query, pool, runAutoMigrations } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (!pool) {
      return NextResponse.json({ 
        connected: false, 
        error: 'DATABASE_URL or MYSQL_DATABASE_URL is missing in env. Next.js must be restarted to load new variables.' 
      });
    }
    
    const timeResult = await query(`SELECT NOW() as now`);
    await runAutoMigrations();
    
    // Check tables and counts
    const clientCount = await query(`SELECT count(*) as count FROM clients`);
    const invoiceCount = await query(`SELECT count(*) as count FROM invoices`);
    const companyCount = await query(`SELECT count(*) as count FROM company_settings`);
    const itemCount = await query(`SELECT count(*) as count FROM invoice_items`);

    return NextResponse.json({ 
      connected: true, 
      database: 'Aiven MySQL',
      time: timeResult[0].now,
      counts: {
        clients: Number(clientCount[0].count),
        invoices: Number(invoiceCount[0].count),
        companies: Number(companyCount[0].count),
        items: Number(itemCount[0].count)
      },
      message: 'Aiven MySQL is successfully connected! Tables and migrated data verified.'
    });
  } catch (err: any) {
    console.error('Diagnostic DB connection error:', err);
    return NextResponse.json({ 
      connected: false, 
      error: err.message 
    }, { status: 500 });
  }
}
