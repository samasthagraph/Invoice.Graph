'use client';

import React, { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Printer, ExternalLink, Copy, Check } from 'lucide-react';
import { Asset, CompanySettings } from '@/types';
import { formatCurrency } from '@/lib/utils';
import Link from 'next/link';

interface AssetQrModalProps {
  asset: Asset;
  company?: CompanySettings | null;
  onClose: () => void;
}

export default function AssetQrModal({ asset, company, onClose }: AssetQrModalProps) {
  const [copied, setCopied] = React.useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const assetIdentifier = asset.slug || asset.id;
  const assetUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/assets/${assetIdentifier}`
      : `/assets/${assetIdentifier}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(assetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handlePrint = () => {
    const printContents = printRef.current?.innerHTML;
    if (!printContents) return;

    const printWindow = window.open('', '_blank', 'width=450,height=600');
    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR Label - ${asset.name}</title>
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              margin: 0;
              background: #fff;
            }
            .label-card {
              border: 2px solid #0f172a;
              border-radius: 12px;
              padding: 24px;
              text-align: center;
              width: 300px;
            }
            .company {
              font-size: 12px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.08em;
              color: #475569;
              margin-bottom: 12px;
            }
            .qr-wrap {
              display: flex;
              justify-content: center;
              margin: 12px 0;
            }
            .name {
              font-size: 18px;
              font-weight: 700;
              color: #0f172a;
              margin: 8px 0 4px;
            }
            .serial {
              font-size: 13px;
              font-family: monospace;
              color: #334155;
              margin-bottom: 6px;
            }
            .rate {
              font-size: 12px;
              color: #64748b;
            }
            @media print {
              body { min-height: auto; padding: 16px; }
            }
          </style>
        </head>
        <body>
          <div class="label-card">
            <div class="company">${company?.company_name || 'Asset Inventory'}</div>
            <div class="qr-wrap">${printRef.current?.querySelector('svg')?.outerHTML || ''}</div>
            <div class="name">${asset.name}</div>
            ${asset.serial_number ? `<div class="serial">SN: ${asset.serial_number}</div>` : ''}
            <div class="rate">Rate: ${formatCurrency(asset.rental_rate)} / day</div>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-semibold text-slate-900">Asset QR Code</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center" ref={printRef}>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            {company?.company_name || 'Asset Inventory'}
          </div>

          <div className="p-4 bg-white border-2 border-slate-200 rounded-2xl shadow-sm mb-4">
            <QRCodeSVG
              value={assetUrl}
              size={192}
              level="M"
              includeMargin={false}
            />
          </div>

          <h4 className="text-lg font-bold text-slate-900">{asset.name}</h4>
          {asset.serial_number && (
            <p className="text-sm font-mono text-slate-600 mt-1">
              SN: {asset.serial_number}
            </p>
          )}
          <p className="text-sm text-slate-500 mt-1">
            {formatCurrency(asset.rental_rate)} / day
          </p>
        </div>

        <div className="px-6 pb-6 flex flex-col gap-2.5">
          <div className="flex gap-2.5">
            <button
              onClick={handlePrint}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-xl hover:bg-slate-800 transition-colors"
            >
              <Printer className="w-4 h-4" />
              Print QR Label
            </button>
            <button
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>

          <Link
            href={`/assets/${assetIdentifier}`}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            Open Asset & Company Details Page
          </Link>
        </div>
      </div>
    </div>
  );
}
