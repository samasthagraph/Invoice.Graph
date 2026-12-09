'use client';

import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle,
  AlertCircle,
  Trash2,
  Loader2,
} from 'lucide-react';
import { AssetStatus } from '@/types';

interface ParsedAssetRow {
  id: string;
  assetName: string;
  quantity: number;
  brand: string;
  purchasedFrom: string;
  notes: string;
  rentalRate: number;
  status: AssetStatus;
}

interface AssetExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: () => void;
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getField(row: Record<string, any>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    const normCandidate = normalizeKey(candidate);
    const found = entries.find(([k]) => normalizeKey(k) === normCandidate);
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return '';
}

export default function AssetExcelImportModal({
  isOpen,
  onClose,
  onImported,
}: AssetExcelImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedAssetRow[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [expandQuantity, setExpandQuantity] = useState<boolean>(true);
  const [importing, setImporting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        'Asset Name': 'Sony A7 IV Camera',
        Quantity: 2,
        Brand: 'Sony',
        'Purchased From': 'ImagePro Kochi',
        Notes: 'Includes 28-70mm kit lens & battery',
      },
      {
        'Asset Name': 'Godox SL60W LED Light',
        Quantity: 3,
        Brand: 'Godox',
        'Purchased From': 'Studio Gear India',
        Notes: 'With reflector and power cable',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = [
      { wch: 24 },
      { wch: 10 },
      { wch: 16 },
      { wch: 22 },
      { wch: 36 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Assets');
    XLSX.writeFile(wb, 'assets_import_template.xlsx');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setError('The uploaded Excel file has no sheets.');
        return;
      }
      const worksheet = workbook.Sheets[firstSheetName];
      const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
        defval: '',
      });

      if (jsonRows.length === 0) {
        setError('No data rows found in the first sheet.');
        setRows([]);
        return;
      }

      const parsed: ParsedAssetRow[] = jsonRows
        .map((r, idx) => {
          const assetName = getField(r, ['Asset Name', 'Name', 'Item Name', 'Asset']);
          const qtyRaw = getField(r, ['Quantity', 'Qty', 'Count']);
          const parsedQty = Math.max(1, parseInt(qtyRaw, 10) || 1);
          const brand = getField(r, ['Brand', 'Make', 'Manufacturer']);
          const purchasedFrom = getField(r, ['Purchased From', 'Vendor', 'Supplier', 'Store']);
          const notes = getField(r, ['Notes', 'Note', 'Description', 'Remarks']);
          const rateRaw = getField(r, ['Rental Rate', 'Rate', 'Price']);
          const rentalRate = Math.max(0, parseFloat(rateRaw) || 0);

          return {
            id: `${idx}-${Date.now()}`,
            assetName,
            quantity: parsedQty,
            brand,
            purchasedFrom,
            notes,
            rentalRate,
            status: 'available' as AssetStatus,
          };
        })
        .filter((r) => r.assetName.length > 0);

      if (parsed.length === 0) {
        setError('Could not find any rows with an "Asset Name" column.');
        setRows([]);
        return;
      }

      setRows(parsed);
    } catch (err: any) {
      console.error('Excel parse error:', err);
      setError('Failed to parse Excel file. Please check the file format.');
    }
  };

  const updateRow = (id: string, field: keyof ParsedAssetRow, value: any) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
  };

  const totalAssetsToCreate = expandQuantity
    ? rows.reduce((sum, r) => sum + (Number(r.quantity) || 1), 0)
    : rows.length;

  const handleImport = async () => {
    if (rows.length === 0) return;
    setImporting(true);
    setError('');

    try {
      const itemsToCreate: Array<{
        name: string;
        description: string;
        rental_rate: number;
        status: AssetStatus;
      }> = [];

      for (const row of rows) {
        const qty = Math.max(1, Number(row.quantity) || 1);
        const metaParts: string[] = [];
        if (row.brand) metaParts.push(`Brand: ${row.brand}`);
        if (row.purchasedFrom) metaParts.push(`Purchased From: ${row.purchasedFrom}`);
        if (!expandQuantity && qty > 1) metaParts.push(`Quantity: ${qty}`);
        const metaLine = metaParts.join(' | ');
        const fullDescription = [metaLine, row.notes].filter(Boolean).join('\n');

        if (expandQuantity && qty > 1) {
          for (let i = 1; i <= qty; i++) {
            itemsToCreate.push({
              name: `${row.assetName} #${i}`,
              description: fullDescription,
              rental_rate: Number(row.rentalRate) || 0,
              status: row.status,
            });
          }
        } else {
          itemsToCreate.push({
            name: row.assetName,
            description: fullDescription,
            rental_rate: Number(row.rentalRate) || 0,
            status: row.status,
          });
        }
      }

      const res = await fetch('/api/assets/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsToCreate }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import assets');
      }

      onImported();
      setRows([]);
      setFileName('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Import Assets from Excel
              </h2>
              <p className="text-xs text-slate-500">
                Columns: Asset Name, Quantity, Brand, Purchased From, Notes
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* Upload & Template Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm cursor-pointer"
              >
                <Upload className="h-4 w-4 mr-2" />
                {fileName ? 'Change Excel File' : 'Choose Excel File'}
              </button>
              <span className="text-sm text-slate-600 truncate max-w-xs">
                {fileName || 'No file selected (.xlsx, .xls, .csv)'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center justify-center px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 mr-1.5" />
              Download Sample Excel
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Options & Preview */}
          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={expandQuantity}
                    onChange={(e) => setExpandQuantity(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    Expand Quantity into individual assets (e.g. Qty 3 → #1, #2, #3)
                  </span>
                </label>

                <div className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-full">
                  {rows.length} rows → {totalAssetsToCreate} assets to create
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3">Asset Name</th>
                      <th className="py-2.5 px-2 w-16">Qty</th>
                      <th className="py-2.5 px-3">Brand</th>
                      <th className="py-2.5 px-3">Purchased From</th>
                      <th className="py-2.5 px-3">Notes</th>
                      <th className="py-2.5 px-2 w-24">Rate/day</th>
                      <th className="py-2.5 px-2 w-28">Status</th>
                      <th className="py-2.5 px-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/60">
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.assetName}
                            onChange={(e) =>
                              updateRow(row.id, 'assetName', e.target.value)
                            }
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min={1}
                            value={row.quantity}
                            onChange={(e) =>
                              updateRow(
                                row.id,
                                'quantity',
                                Math.max(1, parseInt(e.target.value, 10) || 1)
                              )
                            }
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.brand}
                            onChange={(e) =>
                              updateRow(row.id, 'brand', e.target.value)
                            }
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.purchasedFrom}
                            onChange={(e) =>
                              updateRow(row.id, 'purchasedFrom', e.target.value)
                            }
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.notes}
                            onChange={(e) =>
                              updateRow(row.id, 'notes', e.target.value)
                            }
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min={0}
                            value={row.rentalRate}
                            onChange={(e) =>
                              updateRow(
                                row.id,
                                'rentalRate',
                                Math.max(0, parseFloat(e.target.value) || 0)
                              )
                            }
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={row.status}
                            onChange={(e) =>
                              updateRow(
                                row.id,
                                'status',
                                e.target.value as AssetStatus
                              )
                            }
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-slate-900 bg-white focus:outline-none focus:border-indigo-500"
                          >
                            <option value="available">Available</option>
                            <option value="maintenance">Maintenance</option>
                          </select>
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeRow(row.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={rows.length === 0 || importing}
            onClick={handleImport}
            className="inline-flex items-center px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-all shadow-sm cursor-pointer"
          >
            {importing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4 mr-2" />
                Import {totalAssetsToCreate > 0 ? `${totalAssetsToCreate} Assets` : ''}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
