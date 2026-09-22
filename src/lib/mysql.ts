import mysql from 'mysql2/promise';

const connectionUri = process.env.MYSQL_DATABASE_URL || process.env.DATABASE_URL;

function createPool() {
  if (!connectionUri) return null;

  try {
    const parsed = new URL(connectionUri);
    return mysql.createPool({
      host: parsed.hostname,
      port: parseInt(parsed.port || '3306', 10),
      user: parsed.username,
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, '') || 'defaultdb',
      ssl: {
        rejectUnauthorized: false
      },
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true
    });
  } catch {
    return mysql.createPool({
      uri: connectionUri,
      ssl: {
        rejectUnauthorized: false
      },
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  }
}

export const pool = createPool();

// Generic query helper
export async function query<T = any>(sql: string, params: any[] = []): Promise<T> {
  if (!pool) {
    throw new Error('MySQL connection pool is not configured');
  }
  const [rows] = await pool.query(sql, params);
  return rows as T;
}

let migrationsRan = false;

// Auto-migration to ensure all tables exist in MySQL
export async function runAutoMigrations() {
  if (!pool || migrationsRan) return;
  try {
    // 1. Clients table
    await query(`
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

    // 2. Company settings table
    await query(`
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

    // 3. Invoices table
    await query(`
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

    // 4. Invoice Items table
    await query(`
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

    // 5. Assets table
    await query(`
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

    // 6. Rental records table
    await query(`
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

    migrationsRan = true;
    console.log('MySQL auto-migrations executed successfully.');
  } catch (err) {
    console.error('MySQL migration check failed:', err);
  }
}
