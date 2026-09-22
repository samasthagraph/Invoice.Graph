import { neon } from '@neondatabase/serverless';

const databaseUrl = process.env.DATABASE_URL;

export const sql = databaseUrl ? neon(databaseUrl) : null;

// Self-healing migrations that run once on serverless invocation
export async function runAutoMigrations() {
  if (!sql) return;
  try {
    // Enable UUID extension just in case
    await sql`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`;
    
    // 1. Create clients table
    await sql`
      CREATE TABLE IF NOT EXISTS clients (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        slug TEXT UNIQUE,
        company_name TEXT,
        email TEXT,
        phone TEXT,
        address TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      );
    `;
    
    // 2. Create invoices table
    await sql`
      CREATE TABLE IF NOT EXISTS invoices (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        document_type TEXT NOT NULL,
        document_number TEXT NOT NULL UNIQUE,
        client_id UUID REFERENCES clients(id) ON DELETE RESTRICT NOT NULL,
        issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
        due_date DATE NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        subtotal NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        tax_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        discount_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        grand_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        advance_payment NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        project_description TEXT,
        notes TEXT,
        tax_enabled BOOLEAN NOT NULL DEFAULT true,
        show_bank_details BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      );
    `;
    
    // 3. Create invoice_items table
    await sql`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE NOT NULL,
        description TEXT NOT NULL,
        quantity NUMERIC(12,2) NOT NULL,
        unit_price NUMERIC(12,2) NOT NULL,
        tax_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        discount_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        total NUMERIC(12,2) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      );
    `;
    
    // 4. Create company_settings table
    await sql`
      CREATE TABLE IF NOT EXISTS company_settings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_name TEXT NOT NULL,
        company_email TEXT,
        company_phone TEXT,
        company_address TEXT,
        tax_id TEXT,
        logo_url TEXT,
        bank_name TEXT,
        bank_account_no TEXT,
        bank_ifsc TEXT,
        account_holder TEXT,
        bank_branch TEXT,
        gpay_number TEXT,
        default_terms_invoice TEXT,
        default_terms_quotation TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      );
    `;

    // 5. Create assets table
    await sql`
      CREATE TABLE IF NOT EXISTS assets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        description TEXT,
        serial_number TEXT,
        rental_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
        status TEXT NOT NULL DEFAULT 'available',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      );
    `;

    // 6. Create rental_records table
    await sql`
      CREATE TABLE IF NOT EXISTS rental_records (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        asset_id UUID REFERENCES assets(id) ON DELETE CASCADE NOT NULL,
        client_id UUID REFERENCES clients(id) ON DELETE RESTRICT NOT NULL,
        checkout_date DATE NOT NULL,
        expected_return_date DATE,
        actual_return_date DATE,
        rental_rate_at_checkout NUMERIC(12,2) NOT NULL,
        status TEXT NOT NULL DEFAULT 'rented',
        notes TEXT,
        invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      );
    `;

    // 7. Run column sync migrations for existing databases
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL;`;
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS account_holder TEXT;`;
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS bank_branch TEXT;`;
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS gpay_number TEXT;`;
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS default_terms_invoice TEXT;`;
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS default_terms_quotation TEXT;`;
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT false;`;
    await sql`ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS viewer_pin TEXT;`;
    await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS project_description TEXT;`;
    await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS advance_payment NUMERIC(12,2) NOT NULL DEFAULT 0.00;`;
    await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tax_enabled BOOLEAN NOT NULL DEFAULT true;`;
    await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS show_bank_details BOOLEAN NOT NULL DEFAULT true;`;
    await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS is_hidden_from_viewer BOOLEAN NOT NULL DEFAULT false;`;
    await sql`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES company_settings(id) ON DELETE SET NULL;`;
    await sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS slug TEXT;`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_slug ON clients (slug) WHERE slug IS NOT NULL;`;
    await sql`
      UPDATE company_settings 
      SET is_default = true 
      WHERE id = (SELECT id FROM company_settings ORDER BY created_at ASC LIMIT 1) 
      AND NOT EXISTS (SELECT 1 FROM company_settings WHERE is_default = true);
    `;
    
    console.log('Neon DB auto-migrations executed successfully.');
  } catch (err) {
    console.error('Neon DB migration failed:', err);
  }
}
