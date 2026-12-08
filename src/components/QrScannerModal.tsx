'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, Upload, QrCode, AlertCircle } from 'lucide-react';

export interface ScannedAssetData {
  rawCode: string;
  id?: string;
  name?: string;
  serial_number?: string;
  rental_rate?: number;
  description?: string;
}

interface QrScannerModalProps {
  onClose: () => void;
  onScanResult: (data: ScannedAssetData) => void;
}

export function parseQrPayload(raw: string): ScannedAssetData {
  const trimmed = raw.trim();

  // 1. Check if it's a URL pointing to /assets/<id>
  const assetUrlMatch = trimmed.match(/\/assets\/([a-zA-Z0-9-]+)/);
  if (assetUrlMatch && assetUrlMatch[1]) {
    return { rawCode: trimmed, id: assetUrlMatch[1] };
  }

  // 2. Check if it's a raw UUID
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return { rawCode: trimmed, id: trimmed };
  }

  // 3. Check if it's JSON
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        rawCode: trimmed,
        id: parsed.id || undefined,
        name: parsed.name || parsed.product_name || parsed.title || '',
        serial_number: parsed.serial_number || parsed.serial || parsed.sn || parsed.sku || '',
        rental_rate: Number(parsed.rental_rate || parsed.rate || parsed.price || 0),
        description: parsed.description || parsed.details || ''
      };
    } catch {
      // fall through
    }
  }

  // 4. Check if it's key-value lines (e.g. "Name: Drill\nSerial: SN-123\nRate: 500")
  if (trimmed.includes(':')) {
    const lines = trimmed.split(/\r?\n|;/);
    const result: ScannedAssetData = { rawCode: trimmed };
    let matchedAny = false;
    for (const line of lines) {
      const [keyRaw, ...valParts] = line.split(':');
      if (!valParts.length) continue;
      const key = keyRaw.trim().toLowerCase();
      const val = valParts.join(':').trim();
      if (key.includes('name') || key.includes('product')) {
        result.name = val;
        matchedAny = true;
      } else if (key.includes('serial') || key === 'sn' || key.includes('sku')) {
        result.serial_number = val;
        matchedAny = true;
      } else if (key.includes('rate') || key.includes('price')) {
        result.rental_rate = Number(val.replace(/[^0-9.]/g, '')) || 0;
        matchedAny = true;
      } else if (key.includes('desc')) {
        result.description = val;
        matchedAny = true;
      }
    }
    if (matchedAny) return result;
  }

  // 5. Fallback: treat as raw QR code (user will enter product details)
  return {
    rawCode: trimmed
  };
}

export default function QrScannerModal({ onClose, onScanResult }: QrScannerModalProps) {
  const [mode, setMode] = useState<'camera' | 'upload' | 'manual'>('camera');
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== 'camera') return;

    let isMounted = true;
    const readerId = 'qr-reader-container';
    const html5QrCode = new Html5Qrcode(readerId);
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (!isMounted) return;
          html5QrCode
            .stop()
            .catch(() => {})
            .finally(() => {
              onScanResult(parseQrPayload(decodedText));
            });
        },
        () => {
          // ignore per-frame scan errors
        }
      )
      .catch((err) => {
        if (!isMounted) return;
        setError(
          'Camera access unavailable or permission denied. You can upload a QR image or paste the QR text below.'
        );
        console.warn('QR camera start error:', err);
      });

    return () => {
      isMounted = false;
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [mode, onScanResult]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    try {
      const html5QrCode = new Html5Qrcode('qr-file-reader-temp');
      const decodedText = await html5QrCode.scanFile(file, true);
      onScanResult(parseQrPayload(decodedText));
    } catch {
      setError('Could not detect a valid QR code in the selected image.');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    onScanResult(parseQrPayload(manualInput));
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-slate-900" />
            <h3 className="text-lg font-semibold text-slate-900">Scan Asset QR Code</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Mode Switcher */}
          <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('camera');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors ${
                mode === 'camera'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Camera
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('upload');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors ${
                mode === 'upload'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Image
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('manual');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors ${
                mode === 'manual'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              Paste/Type
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'camera' && (
            <div className="space-y-2">
              <div
                id="qr-reader-container"
                className="w-full min-h-[260px] bg-slate-950 rounded-xl overflow-hidden"
              />
              <p className="text-xs text-center text-slate-500">
                Point your camera at the QR code attached to the product.
              </p>
            </div>
          )}

          {mode === 'upload' && (
            <div className="space-y-3">
              <div id="qr-file-reader-temp" className="hidden" />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-slate-400 hover:bg-slate-50 transition-colors"
              >
                <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">Click to upload QR code image</p>
                <p className="text-xs text-slate-500 mt-1">PNG, JPG, or WebP</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          )}

          {mode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  QR Code Content / URL / JSON / Serial
                </label>
                <textarea
                  rows={4}
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder='Paste QR URL, JSON ({"name":"Generator","serial_number":"GEN-01","rental_rate":500}), or serial number...'
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-slate-900 text-white text-sm font-medium rounded-xl hover:bg-slate-800 transition-colors"
              >
                Process QR Data
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
