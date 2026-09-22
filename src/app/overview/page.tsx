'use client';

import React, { useEffect, useState } from 'react';
import { 
  TrendingUp, 
  Clock, 
  FileCheck2, 
  DollarSign, 
  Search, 
  FileText, 
  Eye, 
  Lock, 
  ShieldCheck, 
  X, 
  Building2, 
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { db } from '@/lib/db';
import { Invoice, CompanySettings } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function OverviewPortal() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [companies, setCompanies] = useState<CompanySettings[]>([]);
  const [loading, setLoading] = useState(true);

  // Authentication State
  const [pinRequired, setPinRequired] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'invoice' | 'quotation'>('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Document Detail Modal State
  const [selectedDoc, setSelectedDoc] = useState<Invoice | null>(null);

  // Stats
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [pendingCollections, setPendingCollections] = useState(0);
  const [totalInvoiced, setTotalInvoiced] = useState(0);
  const [quotePipeline, setQuotePipeline] = useState(0);

  // Check PIN auth on mount
  useEffect(() => {
    async function checkAuth() {
      try {
        setCheckingAuth(true);
        const res = await fetch('/api/viewer/auth');
        const data = await res.json();
        
        if (data.pinRequired) {
          setPinRequired(true);
          const cachedAuth = sessionStorage.getItem('overview_authenticated');
          if (cachedAuth === 'true') {
            setIsAuthenticated(true);
            loadOverviewData();
          }
        } else {
          setPinRequired(false);
          setIsAuthenticated(true);
          loadOverviewData();
        }
      } catch (err) {
        console.error('Failed to check auth status', err);
        setIsAuthenticated(true);
        loadOverviewData();
      } finally {
        setCheckingAuth(false);
      }
    }

    checkAuth();
  }, []);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    try {
      const res = await fetch('/api/viewer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput })
      });
      const data = await res.json();
      if (res.ok && data.authenticated) {
        setIsAuthenticated(true);
        sessionStorage.setItem('overview_authenticated', 'true');
        loadOverviewData();
      } else {
        setPinError(data.error || 'Incorrect PIN code');
      }
    } catch (err) {
      setPinError('Failed to verify PIN. Please try again.');
    }
  };

  const loadOverviewData = async () => {
    try {
      setLoading(true);
      // Fetch only documents visible to overview
      const [allInvoices, allCompanies] = await Promise.all([
        db.getInvoices({ viewerOnly: true }),
        db.getCompanies()
      ]);

      setInvoices(allInvoices);
      setCompanies(allCompanies);

      // Calculations based ONLY on visible data
      let revenue = 0;      // Paid invoices
      let pending = 0;      // Unpaid or sent invoices
      let invoicedSum = 0;  // Total invoice grand totals
      let quotesSum = 0;    // Total quotation grand totals

      allInvoices.forEach(inv => {
        if (inv.document_type === 'invoice') {
          invoicedSum += Number(inv.grand_total);
          if (inv.status === 'paid') {
            revenue += Number(inv.grand_total);
          } else if (inv.status === 'unpaid' || inv.status === 'sent') {
            pending += Number(inv.grand_total);
          }
        } else if (inv.document_type === 'quotation') {
          if (inv.status !== 'rejected' && inv.status !== 'expired') {
            quotesSum += Number(inv.grand_total);
          }
        }
      });

      setTotalRevenue(revenue);
      setPendingCollections(pending);
      setTotalInvoiced(invoicedSum);
      setQuotePipeline(quotesSum);
    } catch (err) {
      console.error('Error loading overview data:', err);
    } finally {
      setLoading(false);
    }
  };

  const stats = [
    {
      name: 'Total Revenue',
      value: totalRevenue,
      subtext: 'Paid & settled accounts',
      icon: TrendingUp,
      bgColor: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600',
      iconColor: 'text-emerald-500',
    },
    {
      name: 'Pending Collections',
      value: pendingCollections,
      subtext: 'Sent & unpaid balances',
      icon: Clock,
      bgColor: 'bg-amber-500/10 border-amber-500/20 text-amber-600',
      iconColor: 'text-amber-500',
    },
    {
      name: 'Total Invoiced',
      value: totalInvoiced,
      subtext: 'Accumulated billed value',
      icon: DollarSign,
      bgColor: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-600',
      iconColor: 'text-indigo-500',
    },
    {
      name: 'Quotation Pipeline',
      value: quotePipeline,
      subtext: 'Active negotiation estimates',
      icon: FileCheck2,
      bgColor: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-600',
      iconColor: 'text-cyan-500',
    },
  ];

  // Filtering Logic
  const filteredDocuments = invoices.filter(inv => {
    const searchLower = search.toLowerCase();
    const matchesSearch = 
      inv.document_number.toLowerCase().includes(searchLower) ||
      (inv.client?.name || '').toLowerCase().includes(searchLower) ||
      (inv.client?.company_name || '').toLowerCase().includes(searchLower);

    const matchesType = typeFilter === 'all' || inv.document_type === typeFilter;
    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const allStatuses = Array.from(new Set(invoices.map(inv => inv.status)));

  // PIN Authentication Screen
  if (pinRequired && !isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-100 text-center space-y-6">
          <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto text-indigo-600 shadow-inner">
            <Lock className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Overview Portal Access</h1>
            <p className="text-xs text-slate-500 mt-1.5 font-medium">
              Please enter the access PIN code to view financial summaries.
            </p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div>
              <input
                type="password"
                maxLength={8}
                autoFocus
                placeholder="••••"
                value={pinInput}
                onChange={e => setPinInput(e.target.value)}
                className="w-full text-center text-3xl font-mono tracking-widest bg-slate-50 border border-slate-200 rounded-2xl py-3.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              {pinError && (
                <p className="text-xs text-rose-500 font-bold mt-2 flex items-center justify-center">
                  <AlertCircle className="h-3.5 w-3.5 mr-1" />
                  {pinError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-2xl shadow-md shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all cursor-pointer"
            >
              Unlock Overview
            </button>
          </form>

          <div className="text-[11px] text-slate-400 font-medium">
            Graph.Invoice — Executive Overview
          </div>
        </div>
      </div>
    );
  }

  if (loading || checkingAuth) {
    return (
      <div className="min-h-screen w-full bg-slate-50 p-6 lg:p-10 space-y-8 animate-pulse">
        <div className="flex justify-between items-center border-b border-slate-200 pb-6">
          <div className="space-y-2">
            <div className="h-8 bg-slate-200 rounded-xl w-60"></div>
            <div className="h-4 bg-slate-200 rounded w-80"></div>
          </div>
          <div className="h-10 bg-slate-200 rounded-xl w-32"></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-32 bg-slate-200 rounded-2xl"></div>
          ))}
        </div>
        <div className="h-96 bg-slate-200 rounded-2xl"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-800">
      {/* Standalone Executive Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800 px-6 lg:px-10 py-4 sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600/20 p-2.5 rounded-xl border border-indigo-500/30">
              <ShieldCheck className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-base tracking-wide text-white">Graph.Invoice</span>
                <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Overview
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Executive Summary</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {pinRequired && (
              <button
                onClick={() => {
                  sessionStorage.removeItem('overview_authenticated');
                  setIsAuthenticated(false);
                }}
                className="px-3.5 py-1.5 border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Lock Overview
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto p-6 lg:p-10 space-y-8">
        
        {/* Banner */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center">
              Executive Overview
              <Sparkles className="h-5 w-5 text-indigo-500 ml-2.5" />
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Live tracking of revenue collections, billing records, and active quotation negotiations.
            </p>
          </div>
          <div className="text-xs font-semibold text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-xs flex items-center">
            <span className="w-2 h-2 rounded-full bg-emerald-500 mr-2 animate-ping"></span>
            Sync Active: {invoices.length} Documents Available
          </div>
        </div>

        {/* 4 Financial Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <div 
                key={idx}
                className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-semibold text-slate-500">{stat.name}</span>
                  <div className={`p-2.5 rounded-xl border ${stat.bgColor}`}>
                    <Icon className={`h-5 w-5 ${stat.iconColor}`} />
                  </div>
                </div>
                <div>
                  <h3 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {formatCurrency(stat.value)}
                  </h3>
                  <p className="text-xs text-slate-400 font-medium mt-1">{stat.subtext}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Collection Status Progress Bar */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Settlement Progress</h2>
            <span className="text-xs font-bold text-indigo-600">
              {totalInvoiced > 0 ? ((totalRevenue / totalInvoiced) * 100).toFixed(0) : 0}% Realized
            </span>
          </div>
          <div className="overflow-hidden h-3 text-xs flex rounded-full bg-slate-100">
            <div 
              style={{ width: `${totalInvoiced > 0 ? (totalRevenue / totalInvoiced) * 100 : 0}%` }}
              className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500"
            ></div>
          </div>
          <div className="flex justify-between items-center text-xs text-slate-500 mt-3 pt-3 border-t border-slate-50">
            <div><strong>Collected:</strong> {formatCurrency(totalRevenue)}</div>
            <div><strong>Pending:</strong> {formatCurrency(pendingCollections)}</div>
            <div><strong>Total Invoiced:</strong> {formatCurrency(totalInvoiced)}</div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3.5 top-3 h-4.5 w-4.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by client name, company, or document number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10.5 pr-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div className="w-full md:w-48">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="invoice">Invoices Only</option>
                <option value="quotation">Quotations Only</option>
              </select>
            </div>

            <div className="w-full md:w-48">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value="all">All Statuses</option>
                {allStatuses.map(status => (
                  <option key={status} value={status} className="capitalize">
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Read-Only Documents Table */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
          {filteredDocuments.length === 0 ? (
            <div className="p-16 text-center">
              <FileText className="h-12 w-12 text-slate-300 mx-auto mb-3.5" />
              <h3 className="text-sm font-bold text-slate-700">No documents found</h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto mt-1">
                There are no visible documents matching your filter criteria.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Number</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Client / Company</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Type</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Dates</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Amount</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocuments.map((inv) => (
                    <tr 
                      key={inv.id}
                      onClick={() => setSelectedDoc(inv)}
                      className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                    >
                      <td className="px-6 py-4.5">
                        <span className="font-bold text-slate-700 group-hover:text-indigo-600 text-sm">
                          {inv.document_number}
                        </span>
                      </td>

                      <td className="px-6 py-4.5">
                        <div className="text-sm font-bold text-slate-700">{inv.client?.name || 'Unknown'}</div>
                        {inv.client?.company_name && (
                          <div className="text-[11px] text-slate-400">{inv.client.company_name}</div>
                        )}
                      </td>

                      <td className="px-6 py-4.5 text-xs font-bold">
                        <span className={`px-2.5 py-0.5 rounded-full ${
                          inv.document_type === 'invoice' 
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' 
                            : 'bg-amber-50 text-amber-700 border border-amber-100'
                        }`}>
                          {inv.document_type}
                        </span>
                      </td>

                      <td className="px-6 py-4.5 text-xs font-semibold text-slate-500">
                        <div>Issued: {formatDate(inv.issue_date)}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">Due: {formatDate(inv.due_date)}</div>
                      </td>

                      <td className="px-6 py-4.5 text-sm font-extrabold text-slate-800">
                        {formatCurrency(inv.grand_total)}
                      </td>

                      <td className="px-6 py-4.5">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          inv.status === 'paid' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' :
                          inv.status === 'unpaid' ? 'bg-rose-50 border-rose-100 text-rose-700' :
                          inv.status === 'sent' ? 'bg-blue-50 border-blue-100 text-blue-700' :
                          inv.status === 'draft' ? 'bg-slate-100 border-slate-200 text-slate-600' :
                          'bg-amber-50 border-amber-100 text-amber-700'
                        }`}>
                          {inv.status}
                        </span>
                      </td>

                      <td className="px-6 py-4.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => setSelectedDoc(inv)}
                          className="px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all shadow-xs inline-flex items-center cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5 mr-1 text-slate-400" />
                          View
                        </button>
                      </td>

                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </main>

      {/* Read-Only Document Detail Modal */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="h-5 w-5 text-indigo-400" />
                <span className="font-extrabold text-sm uppercase tracking-wider">
                  {selectedDoc.document_number} — {selectedDoc.document_type.toUpperCase()}
                </span>
              </div>
              <button 
                onClick={() => setSelectedDoc(null)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 md:p-8 space-y-6 max-h-[75vh] overflow-y-auto">
              
              {/* Top Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-5 rounded-2xl border border-slate-200/60">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Billed To</span>
                  <div className="text-base font-extrabold text-slate-800 mt-0.5">{selectedDoc.client?.name || 'Unknown Client'}</div>
                  {selectedDoc.client?.company_name && (
                    <div className="text-xs text-slate-600 font-semibold">{selectedDoc.client.company_name}</div>
                  )}
                  {selectedDoc.client?.phone && (
                    <div className="text-xs text-slate-500 mt-1">Phone: {selectedDoc.client.phone}</div>
                  )}
                  {selectedDoc.client?.address && (
                    <div className="text-xs text-slate-500">{selectedDoc.client.address}</div>
                  )}
                </div>

                <div className="space-y-1.5 md:text-right">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status: </span>
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold border ml-1 ${
                      selectedDoc.status === 'paid' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                      selectedDoc.status === 'unpaid' ? 'bg-rose-50 border-rose-200 text-rose-700' :
                      selectedDoc.status === 'sent' ? 'bg-blue-50 border-blue-200 text-blue-700' :
                      'bg-slate-100 border-slate-200 text-slate-600'
                    }`}>
                      {selectedDoc.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 font-semibold">
                    Issue Date: {formatDate(selectedDoc.issue_date)}
                  </div>
                  <div className="text-xs text-slate-600 font-semibold">
                    Due Date: {formatDate(selectedDoc.due_date)}
                  </div>
                  {selectedDoc.company?.company_name && (
                    <div className="text-xs text-indigo-700 font-bold mt-1">
                      Issuer: {selectedDoc.company.company_name}
                    </div>
                  )}
                </div>
              </div>

              {/* Items Table */}
              {selectedDoc.items && selectedDoc.items.length > 0 && (
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="px-4 py-3">Description</th>
                        <th className="px-4 py-3 text-center">Qty</th>
                        <th className="px-4 py-3 text-right">Unit Price</th>
                        <th className="px-4 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {selectedDoc.items.map((item, i) => (
                        <tr key={i}>
                          <td className="px-4 py-3 font-semibold text-slate-800">{item.description}</td>
                          <td className="px-4 py-3 text-center text-slate-600">{item.quantity}</td>
                          <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(item.unit_price)}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-800">{formatCurrency(item.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Financial Breakdown */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/60 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span className="font-semibold">{formatCurrency(selectedDoc.subtotal)}</span>
                </div>
                {Number(selectedDoc.tax_total) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax Total:</span>
                    <span className="font-semibold">{formatCurrency(selectedDoc.tax_total)}</span>
                  </div>
                )}
                {Number(selectedDoc.discount_total) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount:</span>
                    <span className="font-semibold text-rose-600">-{formatCurrency(selectedDoc.discount_total)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-slate-900 border-t border-slate-200 pt-2">
                  <span>Grand Total:</span>
                  <span>{formatCurrency(selectedDoc.grand_total)}</span>
                </div>
                {Number(selectedDoc.advance_payment) > 0 && (
                  <div className="flex justify-between text-sm font-bold text-emerald-700">
                    <span>Advance Received:</span>
                    <span>{formatCurrency(Number(selectedDoc.advance_payment || 0))}</span>
                  </div>
                )}
                {Number(selectedDoc.advance_payment) > 0 && (
                  <div className="flex justify-between text-sm font-extrabold text-rose-600 border-t border-slate-200 pt-1">
                    <span>Balance Due:</span>
                    <span>{formatCurrency(Number(selectedDoc.grand_total) - Number(selectedDoc.advance_payment || 0))}</span>
                  </div>
                )}
              </div>

              {/* Notes / Terms */}
              {selectedDoc.notes && (
                <div className="text-xs text-slate-500 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                  <span className="font-bold text-slate-700 block mb-1">Terms & Instructions:</span>
                  <p className="whitespace-pre-wrap font-mono leading-relaxed">{selectedDoc.notes}</p>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">
                Overview mode • Read-only
              </span>
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Close View
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
