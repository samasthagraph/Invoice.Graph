'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Boxes,
  Building2,
  CheckCircle,
  Clock,
  AlertCircle,
  Mail,
  Phone,
  MapPin,
  QrCode,
  Hash,
  DollarSign,
  FileText
} from 'lucide-react';
import { Asset, CompanySettings } from '@/types';
import { db } from '@/lib/db';
import { formatCurrency } from '@/lib/utils';
import AssetQrModal from '@/components/AssetQrModal';

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [asset, setAsset] = useState<Asset | null>(null);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);

  useEffect(() => {
    async function load() {
      if (!id) return;
      try {
        setLoading(true);
        const [assetRes, companiesList] = await Promise.all([
          fetch(`/api/assets/${id}`).then(async (r) => {
            if (!r.ok) throw new Error('Asset not found');
            return r.json();
          }),
          db.getCompanies()
        ]);

        setAsset(assetRes);
        const defaultComp = companiesList.find((c) => c.is_default) || companiesList[0] || null;
        setCompany(defaultComp);
      } catch (err: any) {
        setError(err.message || 'Failed to load asset details');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="animate-pulse text-slate-500 text-sm font-medium">
          Loading product & company details...
        </div>
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
        <h1 className="text-xl font-bold text-slate-900">Asset Not Found</h1>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          {error || 'This asset may have been removed or the QR code is invalid.'}
        </p>
        <Link
          href="/assets"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-xl hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Go to Asset List
        </Link>
      </div>
    );
  }

  const statusBadge = () => {
    if (asset.status === 'available') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle className="w-3.5 h-3.5" />
          Available
        </span>
      );
    }
    if (asset.status === 'rented') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock className="w-3.5 h-3.5" />
          Rented Out
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <AlertCircle className="w-3.5 h-3.5" />
        Maintenance
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <Link
            href="/assets"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Asset List
          </Link>

          <button
            onClick={() => setShowQrModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-xl hover:bg-slate-800 transition-colors"
          >
            <QrCode className="w-4 h-4" />
            Print / View QR
          </button>
        </div>

        {/* Product / Asset Details Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                <Boxes className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Product / Asset Details
                </p>
                <h1 className="text-xl font-bold text-slate-900">{asset.name}</h1>
              </div>
            </div>
            {statusBadge()}
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <Hash className="w-3.5 h-3.5" />
                Serial / Asset Number
              </div>
              <p className="text-sm font-mono font-semibold text-slate-900">
                {asset.serial_number || 'N/A'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <DollarSign className="w-3.5 h-3.5" />
                Rental Rate
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {formatCurrency(asset.rental_rate)} / day
              </p>
            </div>

            <div className="sm:col-span-2 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <FileText className="w-3.5 h-3.5" />
                Description & Specifications
              </div>
              <p className="text-sm text-slate-700 whitespace-pre-line">
                {asset.description || 'No additional description provided.'}
              </p>
            </div>
          </div>
        </div>

        {/* Our Company Details Card */}
        {company && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
              {company.logo_url ? (
                <img
                  src={company.logo_url}
                  alt={company.company_name}
                  className="w-11 h-11 rounded-xl object-contain border border-slate-200 bg-white p-1"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Owner / Company Details
                </p>
                <h2 className="text-lg font-bold text-slate-900">{company.company_name}</h2>
              </div>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {company.company_phone && (
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{company.company_phone}</span>
                </div>
              )}
              {company.company_email && (
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{company.company_email}</span>
                </div>
              )}
              {company.company_address && (
                <div className="sm:col-span-2 flex items-start gap-2.5 text-slate-700">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>{company.company_address}</span>
                </div>
              )}
              {company.tax_id && (
                <div className="sm:col-span-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
                  Tax ID / GSTIN: <span className="font-mono font-medium text-slate-700">{company.tax_id}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {showQrModal && (
        <AssetQrModal
          asset={asset}
          company={company}
          onClose={() => setShowQrModal(false)}
        />
      )}
    </div>
  );
}
