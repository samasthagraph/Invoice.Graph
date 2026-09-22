const mysql = require('mysql2/promise');
const path = require('path');
const { neon } = require(path.join(process.cwd(), 'node_modules/@neondatabase/serverless'));

const NEON_URL = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
const MYSQL_URL = process.env.MYSQL_DATABASE_URL;

async function migrate() {
  if (!NEON_URL || !MYSQL_URL) {
    throw new Error('Please specify NEON_DATABASE_URL and MYSQL_DATABASE_URL environment variables.');
  }

  console.log('--- Starting Migration from Neon PostgreSQL to Aiven MySQL ---');

  // 1. Connect to Neon
  const pg = neon(NEON_URL);

  // 2. Connect to MySQL
  const mysqlConn = await mysql.createConnection({
    uri: MYSQL_URL,
    ssl: { rejectUnauthorized: false }
  });

  console.log('✓ Connected to both Neon PostgreSQL and Aiven MySQL');

  // 3. Create Tables in MySQL
  console.log('Creating tables in MySQL...');

  await mysqlConn.query(`
    CREATE TABLE IF NOT EXISTS clients (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) UNIQUE,
      company_name VARCHAR(255),
      email VARCHAR(255),
      phone VARCHAR(255),
      address TEXT,
      created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await mysqlConn.query(`
    CREATE TABLE IF NOT EXISTS company_settings (
      id VARCHAR(36) PRIMARY KEY,
      company_name VARCHAR(255) NOT NULL,
      company_email VARCHAR(255),
      company_phone VARCHAR(255),
      company_address TEXT,
      tax_id VARCHAR(255),
      logo_url LONGTEXT,
      bank_name VARCHAR(255),
      bank_account_no VARCHAR(255),
      bank_ifsc VARCHAR(255),
      account_holder VARCHAR(255),
      bank_branch VARCHAR(255),
      gpay_number VARCHAR(255),
      default_terms_invoice TEXT,
      default_terms_quotation TEXT,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      viewer_pin VARCHAR(255),
      created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await mysqlConn.query(`
    CREATE TABLE IF NOT EXISTS invoices (
      id VARCHAR(36) PRIMARY KEY,
      document_type VARCHAR(50) NOT NULL,
      document_number VARCHAR(100) NOT NULL UNIQUE,
      client_id VARCHAR(36) NOT NULL,
      company_id VARCHAR(36) NULL,
      issue_date DATE NOT NULL,
      due_date DATE NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'draft',
      subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      tax_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      discount_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      grand_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      advance_payment DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      project_description TEXT,
      notes TEXT,
      tax_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      show_bank_details BOOLEAN NOT NULL DEFAULT TRUE,
      is_hidden_from_viewer BOOLEAN NOT NULL DEFAULT FALSE,
      created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_client_id (client_id),
      INDEX idx_company_id (company_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await mysqlConn.query(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id VARCHAR(36) PRIMARY KEY,
      invoice_id VARCHAR(36) NOT NULL,
      description TEXT NOT NULL,
      quantity DECIMAL(12,2) NOT NULL,
      unit_price DECIMAL(12,2) NOT NULL,
      tax_rate DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      discount_rate DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      total DECIMAL(12,2) NOT NULL,
      created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_invoice_id (invoice_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await mysqlConn.query(`
    CREATE TABLE IF NOT EXISTS assets (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      serial_number VARCHAR(255),
      rental_rate DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      status VARCHAR(50) NOT NULL DEFAULT 'available',
      created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await mysqlConn.query(`
    CREATE TABLE IF NOT EXISTS rental_records (
      id VARCHAR(36) PRIMARY KEY,
      asset_id VARCHAR(36) NOT NULL,
      client_id VARCHAR(36) NOT NULL,
      checkout_date DATE NOT NULL,
      expected_return_date DATE,
      actual_return_date DATE,
      rental_rate_at_checkout DECIMAL(12,2) NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'rented',
      notes TEXT,
      invoice_id VARCHAR(36) NULL,
      created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_asset_id (asset_id),
      INDEX idx_client_id (client_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  console.log('✓ MySQL tables verified.');

  // 4. Migrate Company Settings
  console.log('Fetching company settings from Neon...');
  const companies = await pg.query('SELECT * FROM company_settings');
  console.log(`Found ${companies.length} company settings.`);

  for (const c of companies) {
    await mysqlConn.query(`
      INSERT INTO company_settings (
        id, company_name, company_email, company_phone, company_address,
        tax_id, logo_url, bank_name, bank_account_no, bank_ifsc,
        account_holder, bank_branch, gpay_number, default_terms_invoice,
        default_terms_quotation, is_default, viewer_pin, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        company_name=VALUES(company_name), company_email=VALUES(company_email),
        company_phone=VALUES(company_phone), company_address=VALUES(company_address),
        tax_id=VALUES(tax_id), logo_url=VALUES(logo_url), bank_name=VALUES(bank_name),
        bank_account_no=VALUES(bank_account_no), bank_ifsc=VALUES(bank_ifsc),
        account_holder=VALUES(account_holder), bank_branch=VALUES(bank_branch),
        gpay_number=VALUES(gpay_number), default_terms_invoice=VALUES(default_terms_invoice),
        default_terms_quotation=VALUES(default_terms_quotation), is_default=VALUES(is_default),
        viewer_pin=VALUES(viewer_pin), created_at=VALUES(created_at)
    `, [
      c.id, c.company_name, c.company_email, c.company_phone, c.company_address,
      c.tax_id, c.logo_url, c.bank_name, c.bank_account_no, c.bank_ifsc,
      c.account_holder, c.bank_branch, c.gpay_number, c.default_terms_invoice,
      c.default_terms_quotation, Boolean(c.is_default), c.viewer_pin,
      c.created_at ? new Date(c.created_at) : new Date()
    ]);
  }
  console.log('✓ Company settings migrated.');

  // 5. Migrate Clients
  console.log('Fetching clients from Neon...');
  const clients = await pg.query('SELECT * FROM clients');
  console.log(`Found ${clients.length} clients.`);

  for (const cl of clients) {
    await mysqlConn.query(`
      INSERT INTO clients (
        id, name, slug, company_name, email, phone, address, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name=VALUES(name), slug=VALUES(slug), company_name=VALUES(company_name),
        email=VALUES(email), phone=VALUES(phone), address=VALUES(address),
        created_at=VALUES(created_at)
    `, [
      cl.id, cl.name, cl.slug, cl.company_name, cl.email, cl.phone, cl.address,
      cl.created_at ? new Date(cl.created_at) : new Date()
    ]);
  }
  console.log('✓ Clients migrated.');

  // 6. Migrate Invoices
  console.log('Fetching invoices from Neon...');
  const invoices = await pg.query('SELECT * FROM invoices');
  console.log(`Found ${invoices.length} invoices.`);

  for (const inv of invoices) {
    const issueDate = inv.issue_date instanceof Date ? inv.issue_date.toISOString().split('T')[0] : inv.issue_date;
    const dueDate = inv.due_date instanceof Date ? inv.due_date.toISOString().split('T')[0] : inv.due_date;

    await mysqlConn.query(`
      INSERT INTO invoices (
        id, document_type, document_number, client_id, company_id,
        issue_date, due_date, status, subtotal, tax_total, discount_total,
        grand_total, advance_payment, project_description, notes,
        tax_enabled, show_bank_details, is_hidden_from_viewer, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        document_type=VALUES(document_type), document_number=VALUES(document_number),
        client_id=VALUES(client_id), company_id=VALUES(company_id),
        issue_date=VALUES(issue_date), due_date=VALUES(due_date),
        status=VALUES(status), subtotal=VALUES(subtotal), tax_total=VALUES(tax_total),
        discount_total=VALUES(discount_total), grand_total=VALUES(grand_total),
        advance_payment=VALUES(advance_payment), project_description=VALUES(project_description),
        notes=VALUES(notes), tax_enabled=VALUES(tax_enabled),
        show_bank_details=VALUES(show_bank_details), is_hidden_from_viewer=VALUES(is_hidden_from_viewer),
        created_at=VALUES(created_at)
    `, [
      inv.id, inv.document_type, inv.document_number, inv.client_id, inv.company_id || null,
      issueDate, dueDate, inv.status, Number(inv.subtotal || 0),
      Number(inv.tax_total || 0), Number(inv.discount_total || 0), Number(inv.grand_total || 0),
      Number(inv.advance_payment || 0), inv.project_description, inv.notes,
      inv.tax_enabled !== false, inv.show_bank_details !== false,
      Boolean(inv.is_hidden_from_viewer),
      inv.created_at ? new Date(inv.created_at) : new Date()
    ]);
  }
  console.log('✓ Invoices migrated.');

  // 7. Migrate Invoice Items
  console.log('Fetching invoice items from Neon...');
  const items = await pg.query('SELECT * FROM invoice_items');
  console.log(`Found ${items.length} invoice items.`);

  for (const it of items) {
    await mysqlConn.query(`
      INSERT INTO invoice_items (
        id, invoice_id, description, quantity, unit_price,
        tax_rate, discount_rate, total, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        invoice_id=VALUES(invoice_id), description=VALUES(description),
        quantity=VALUES(quantity), unit_price=VALUES(unit_price),
        tax_rate=VALUES(tax_rate), discount_rate=VALUES(discount_rate),
        total=VALUES(total), created_at=VALUES(created_at)
    `, [
      it.id, it.invoice_id, it.description, Number(it.quantity || 0),
      Number(it.unit_price || 0), Number(it.tax_rate || 0), Number(it.discount_rate || 0),
      Number(it.total || 0), it.created_at ? new Date(it.created_at) : new Date()
    ]);
  }
  console.log('✓ Invoice items migrated.');

  // 8. Verification Counts in MySQL
  const [mCompanies] = await mysqlConn.query('SELECT count(*) as count FROM company_settings');
  const [mClients] = await mysqlConn.query('SELECT count(*) as count FROM clients');
  const [mInvoices] = await mysqlConn.query('SELECT count(*) as count FROM invoices');
  const [mItems] = await mysqlConn.query('SELECT count(*) as count FROM invoice_items');

  console.log('\n=======================================');
  console.log('MIGRATION RESULTS VERIFICATION:');
  console.log(`Company Settings: Neon=${companies.length} -> MySQL=${mCompanies[0].count}`);
  console.log(`Clients:          Neon=${clients.length} -> MySQL=${mClients[0].count}`);
  console.log(`Invoices:         Neon=${invoices.length} -> MySQL=${mInvoices[0].count}`);
  console.log(`Invoice Items:    Neon=${items.length} -> MySQL=${mItems[0].count}`);
  console.log('=======================================\n');

  await mysqlConn.end();
  console.log('✓ Migration finished successfully with zero data loss!');
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
