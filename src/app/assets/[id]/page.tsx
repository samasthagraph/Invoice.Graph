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
  FileText,
  User,
  Calendar
} from 'lucide-react';
import { Asset, CompanySettings, RentalRecord } from '@/types';
import { db } from '@/lib/db';
import { formatCurrency, formatDate } from '@/lib/utils';
import AssetQrModal from '@/components/AssetQrModal';

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [asset, setAsset] = useState<Asset | null>(null);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [rentalHistory, setRentalHistory] = useState<RentalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);

  useEffect(() => {
    async function load() {
      if (!id) return;
      try {
        setLoading(true);
        const [assetRes, companiesList, allRentals] = await Promise.all([
          fetch(`/api/assets/${id}`).then(async (r) => {
            if (!r.ok) throw new Error('Asset not found');
            return r.json();
          }),
          db.getCompanies(),
          db.getRentalRecords()
        ]);

        setAsset(assetRes);
        const assetRentals = allRentals
          .filter((r) => r.asset_id === assetRes.id)
          .sort((a, b) => new Date(b.checkout_date).getTime() - new Date(a.checkout_date).getTime());
        setRentalHistory(assetRentals);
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
        {/* Rental & Movement Tracking History */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Asset Tracking
              </p>
              <h2 className="text-lg font-bold text-slate-900">
                Rental & Movement History ({rentalHistory.length})
              </h2>
            </div>
            {rentalHistory.find((r) => r.status !== 'returned' && !r.actual_return_date) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                <Clock className="w-3.5 h-3.5" />
                Currently with: {rentalHistory.find((r) => r.status !== 'returned' && !r.actual_return_date)?.client?.name || 'Client'}
              </span>
            )}
          </div>

          <div className="p-6">
            {rentalHistory.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">
                This asset has not been rented out yet.
              </div>
            ) : (
              <div className="space-y-3">
                {rentalHistory.map((r) => {
                  const isReturned = r.status === 'returned' || !!r.actual_return_date;
                  const isOverdue = !isReturned && !!r.expected_return_date && new Date(r.expected_return_date) < new Date(new Date().toISOString().split('T')[0]);
                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <User className="w-4 h-4 text-indigo-500 shrink-0" />
                          <span className="font-bold text-slate-900 text-sm">
                            {r.client?.name || 'Unknown Client'}
                          </span>
                          {r.client?.company_name && (
                            <span className="text-xs text-slate-500">
                              ({r.client.company_name})
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              isReturned
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : isOverdue
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {isReturned ? 'Returned' : isOverdue ? 'Overdue' : 'Currently Out'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            Out: <strong>{formatDate(r.checkout_date)}</strong>
                          </span>
                          {r.expected_return_date && (
                            <span>
                              Expected: <strong>{formatDate(r.expected_return_date)}</strong>
                            </span>
                          )}
                          {r.actual_return_date && (
                            <span className="text-emerald-700">
                              Returned: <strong>{formatDate(r.actual_return_date)}</strong>
                            </span>
                          )}
                        </div>
                        {r.notes && (
                          <p className="text-xs text-slate-500 italic">{r.notes}</p>
                        )}
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-xs font-bold text-slate-800">
                          {formatCurrency(r.rental_rate_at_checkout)} / day
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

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
