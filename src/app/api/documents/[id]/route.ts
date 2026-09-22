import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

function formatDate(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') return val.split('T')[0];
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val);
}

function formatIso(val: any): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;
    
    // 1. Fetch invoice joined with client and company info
    const invRows = await query(`
      SELECT 
        i.*,
        c.name as client_name,
        c.company_name as client_company_name,
        c.email as client_email,
        c.phone as client_phone,
        c.address as client_address,
        cs.id as cs_id,
        cs.company_name as cs_name,
        cs.company_email as cs_email,
        cs.company_phone as cs_phone,
        cs.company_address as cs_address,
        cs.tax_id as cs_tax_id,
        cs.logo_url as cs_logo_url,
        cs.bank_name as cs_bank_name,
        cs.bank_account_no as cs_bank_account_no,
        cs.bank_ifsc as cs_bank_ifsc,
        cs.account_holder as cs_account_holder,
        cs.bank_branch as cs_bank_branch,
        cs.gpay_number as cs_gpay_number,
        cs.default_terms_invoice as cs_default_terms_invoice,
        cs.default_terms_quotation as cs_default_terms_quotation,
        cs.is_default as cs_is_default
      FROM invoices i
      LEFT JOIN clients c ON i.client_id = c.id
      LEFT JOIN company_settings cs ON i.company_id = cs.id
      WHERE i.id = ?
    `, [id]);
    
    const { searchParams } = new URL(req.url);
    const isViewer = searchParams.get('viewer') === 'true';

    if (invRows.length === 0) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }
    
    const row = invRows[0];
    if (isViewer && row.is_hidden_from_viewer) {
      return NextResponse.json({ error: 'Access restricted' }, { status: 404 });
    }
    
    // 2. Fetch invoice items
    const itemRows = await query(`
      SELECT * FROM invoice_items WHERE invoice_id = ?
    `, [id]);
    
    const formattedItems = itemRows.map((item: any) => ({
      id: item.id,
      invoice_id: item.invoice_id,
      description: item.description,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      tax_rate: Number(item.tax_rate),
      discount_rate: Number(item.discount_rate),
      total: Number(item.total)
    }));
    
    const invoice = {
      id: row.id,
      document_type: row.document_type,
      document_number: row.document_number,
      client_id: row.client_id,
      company_id: row.company_id || null,
      issue_date: formatDate(row.issue_date),
      due_date: formatDate(row.due_date),
      status: row.status,
      subtotal: Number(row.subtotal),
      tax_total: Number(row.tax_total),
      discount_total: Number(row.discount_total),
      grand_total: Number(row.grand_total),
      advance_payment: Number(row.advance_payment || 0),
      project_description: row.project_description,
      notes: row.notes,
      tax_enabled: Boolean(row.tax_enabled !== 0 && row.tax_enabled !== false),
      show_bank_details: Boolean(row.show_bank_details !== 0 && row.show_bank_details !== false),
      is_hidden_from_viewer: Boolean(row.is_hidden_from_viewer),
      created_at: formatIso(row.created_at),
      items: formattedItems,
      client: {
        id: row.client_id,
        name: row.client_name,
        company_name: row.client_company_name,
        email: row.client_email,
        phone: row.client_phone,
        address: row.client_address
      },
      company: row.cs_id ? {
        id: row.cs_id,
        company_name: row.cs_name,
        company_email: row.cs_email,
        company_phone: row.cs_phone,
        company_address: row.cs_address,
        tax_id: row.cs_tax_id,
        logo_url: row.cs_logo_url,
        bank_name: row.cs_bank_name,
        bank_account_no: row.cs_bank_account_no,
        bank_ifsc: row.cs_bank_ifsc,
        account_holder: row.cs_account_holder,
        bank_branch: row.cs_bank_branch,
        gpay_number: row.cs_gpay_number,
        default_terms_invoice: row.cs_default_terms_invoice,
        default_terms_quotation: row.cs_default_terms_quotation,
        is_default: Boolean(row.cs_is_default)
      } : undefined
    };
    
    return NextResponse.json(invoice);
  } catch (err: any) {
    console.error('API document GET error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;
    const body = await req.json();
    
    // 1. Update Invoice Details
    await query(
      `UPDATE invoices
       SET 
         document_type = ?,
         document_number = ?,
         client_id = ?,
         company_id = ?,
         issue_date = ?,
         due_date = ?,
         status = ?,
         subtotal = ?,
         tax_total = ?,
         discount_total = ?,
         grand_total = ?,
         advance_payment = ?,
         project_description = ?,
         notes = ?,
         tax_enabled = ?,
         show_bank_details = ?,
         is_hidden_from_viewer = ?
       WHERE id = ?`,
      [
        body.document_type,
        body.document_number,
        body.client_id,
        body.company_id || null,
        body.issue_date,
        body.due_date,
        body.status,
        Number(body.subtotal) || 0,
        Number(body.tax_total) || 0,
        Number(body.discount_total) || 0,
        Number(body.grand_total) || 0,
        Number(body.advance_payment || 0),
        body.project_description || null,
        body.notes || null,
        body.tax_enabled !== false ? 1 : 0,
        body.show_bank_details !== false ? 1 : 0,
        Boolean(body.is_hidden_from_viewer) ? 1 : 0,
        id
      ]
    );
    
    // 2. Delete Existing Items
    await query(`DELETE FROM invoice_items WHERE invoice_id = ?`, [id]);
    
    // 3. Insert New Items
    const insertedItems = [];
    if (body.items && Array.isArray(body.items)) {
      for (const item of body.items) {
        const itemId = crypto.randomUUID();
        await query(
          `INSERT INTO invoice_items (
            id,
            invoice_id, 
            description, 
            quantity, 
            unit_price, 
            tax_rate, 
            discount_rate, 
            total
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            itemId,
            id,
            item.description,
            Number(item.quantity) || 0,
            Number(item.unit_price) || 0,
            Number(item.tax_rate) || 0,
            Number(item.discount_rate) || 0,
            Number(item.total) || 0
          ]
        );
        insertedItems.push({
          id: itemId,
          invoice_id: id,
          description: item.description,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          tax_rate: Number(item.tax_rate),
          discount_rate: Number(item.discount_rate),
          total: Number(item.total)
        });
      }
    }

    const rows = await query(`SELECT * FROM invoices WHERE id = ?`, [id]);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }
    const updatedInvoice = rows[0];
    
    return NextResponse.json({
      ...updatedInvoice,
      issue_date: formatDate(updatedInvoice.issue_date),
      due_date: formatDate(updatedInvoice.due_date),
      created_at: formatIso(updatedInvoice.created_at),
      subtotal: Number(updatedInvoice.subtotal),
      tax_total: Number(updatedInvoice.tax_total),
      discount_total: Number(updatedInvoice.discount_total),
      grand_total: Number(updatedInvoice.grand_total),
      advance_payment: Number(updatedInvoice.advance_payment || 0),
      tax_enabled: Boolean(updatedInvoice.tax_enabled),
      show_bank_details: Boolean(updatedInvoice.show_bank_details),
      is_hidden_from_viewer: Boolean(updatedInvoice.is_hidden_from_viewer),
      items: insertedItems
    });
  } catch (err: any) {
    console.error('API document PUT error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;
    
    // Delete invoice items then invoice (or cascade)
    await query(`DELETE FROM invoice_items WHERE invoice_id = ?`, [id]);
    await query(`DELETE FROM invoices WHERE id = ?`, [id]);
    
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('API document DELETE error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await runAutoMigrations();
    const { id } = await params;
    const body = await req.json();
    
    if (body.status !== undefined) {
      await query(`UPDATE invoices SET status = ? WHERE id = ?`, [body.status, id]);
    }

    if (body.is_hidden_from_viewer !== undefined) {
      await query(`UPDATE invoices SET is_hidden_from_viewer = ? WHERE id = ?`, [Boolean(body.is_hidden_from_viewer) ? 1 : 0, id]);
    }
    
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('API document PATCH error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
