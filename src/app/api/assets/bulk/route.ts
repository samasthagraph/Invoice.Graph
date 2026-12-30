import { NextResponse } from 'next/server';
import { query, runAutoMigrations } from '@/lib/mysql';

interface BulkAssetInput {
  name: string;
  slug?: string | null;
  description?: string | null;
  serial_number?: string | null;
  qr_code?: string | null;
  rental_rate?: number;
  status?: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const items: BulkAssetInput[] = Array.isArray(body?.items) ? body.items : [];

    const validItems = items.filter((item) => item?.name && String(item.name).trim());
    if (validItems.length === 0) {
      return NextResponse.json({ error: 'No assets provided for import' }, { status: 400 });
    }

    const insertedIds: string[] = [];
    const CHUNK_SIZE = 50;

    for (let i = 0; i < validItems.length; i += CHUNK_SIZE) {
      const chunk = validItems.slice(i, i + CHUNK_SIZE);
      const placeholders: string[] = [];
      const values: any[] = [];

      for (const item of chunk) {
        const id = crypto.randomUUID();
        const rawSlug = item.slug && String(item.slug).trim()
          ? String(item.slug)
          : String(item.name || '');
        const baseSlug = rawSlug
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 10)
          .replace(/-+$/g, '');
        const slug = baseSlug ? `${baseSlug}-${id.slice(0, 4)}` : null;
        const serialNumber =
          item.serial_number && String(item.serial_number).trim()
            ? String(item.serial_number).trim()
            : `AST-${Date.now().toString(36).toUpperCase()}-${id.slice(0, 4).toUpperCase()}`;

        placeholders.push('(?, ?, ?, ?, ?, ?, ?, ?)');
        values.push(
          id,
          String(item.name).trim(),
          slug,
          item.description ? String(item.description).trim() : null,
          serialNumber,
          item.qr_code ? String(item.qr_code).trim() : null,
          Number(item.rental_rate) || 0,
          item.status || 'available'
        );
        insertedIds.push(id);
      }

      await query(
        `INSERT INTO assets (id, name, slug, description, serial_number, qr_code, rental_rate, status)
         VALUES ${placeholders.join(', ')}`,
        values
      );
    }

    return NextResponse.json({
      success: true,
      count: insertedIds.length,
      ids: insertedIds,
    });
  } catch (err: any) {
    console.error('API assets bulk POST error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const ids: string[] = Array.isArray(body?.ids) ? body.ids.filter(Boolean) : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: 'No asset IDs provided' }, { status: 400 });
    }

    const placeholders = ids.map(() => '?').join(', ');
    await query(`DELETE FROM assets WHERE id IN (${placeholders})`, ids);

    return NextResponse.json({ success: true, count: ids.length });
  } catch (err: any) {
    console.error('API assets bulk DELETE error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
