'use client';

import React, { useEffect, useState } from 'react';
import { 
  Building, 
  CreditCard, 
  Save, 
  Check,
  Sparkles,
  Upload,
  X,
  FileText,
  FileSpreadsheet,
  RotateCcw,
  Plus,
  Trash2,
  Star,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Lock,
  Globe,
  Copy
} from 'lucide-react';
import { db } from '@/lib/db';
import { CompanySettings } from '@/types';

export default function SettingsPage() {
  const [companies, setCompanies] = useState<CompanySettings[]>([]);
  const [activeCompanyId, setActiveCompanyId] = useState<string>('');
  const [currentCompany, setCurrentCompany] = useState<CompanySettings>({
    id: '',
    company_name: '',
    company_email: '',
    company_phone: '',
    company_address: '',
    tax_id: '',
    logo_url: '',
    bank_name: '',
    bank_account_no: '',
    bank_ifsc: '',
    account_holder: '',
    bank_branch: '',
    gpay_number: '',
    default_terms_invoice: '',
    default_terms_quotation: '',
    is_default: false
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Add Company Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyIsDefault, setNewCompanyIsDefault] = useState(false);
  const [addingCompany, setAddingCompany] = useState(false);

  // Load all companies on mount
  const loadCompaniesData = async (preferredId?: string) => {
    try {
      setLoading(true);
      const list = await db.getCompanies();
      setCompanies(list);
      
      let target = list[0];
      if (preferredId) {
        const found = list.find(c => c.id === preferredId);
        if (found) target = found;
      } else {
        const def = list.find(c => c.is_default);
        if (def) target = def;
      }

      if (target) {
        setActiveCompanyId(target.id);
        setCurrentCompany(target);
      }
    } catch (err) {
      console.error('Failed to load companies', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompaniesData();
  }, []);

  // When switching company tab
  const handleSelectCompany = (comp: CompanySettings) => {
    setActiveCompanyId(comp.id);
    setCurrentCompany(comp);
    setSaveSuccess(false);
    setLogoError(null);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setLogoError(null);
    if (!file) return;

    if (file.size > 1024 * 1024) {
      setLogoError('Image size is too large. Please upload an image smaller than 1MB to preserve database storage.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setCurrentCompany(prev => ({
        ...prev,
        logo_url: base64String
      }));
    };
    reader.onerror = () => {
      setLogoError('Failed to read image file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleClearLogo = () => {
    setCurrentCompany(prev => ({
      ...prev,
      logo_url: ''
    }));
    setLogoError(null);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setCurrentCompany(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      let updated: CompanySettings;
      if (currentCompany.id && currentCompany.id.length > 5) {
        updated = await db.updateCompany(currentCompany.id, currentCompany);
      } else {
        updated = await db.saveCompany(currentCompany);
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      await loadCompaniesData(updated.id);
    } catch (err) {
      console.error('Failed to save company settings', err);
      alert('Failed to save company settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async () => {
    if (!currentCompany.id) return;
    try {
      setSaving(true);
      await db.setDefaultCompany(currentCompany.id);
      await loadCompaniesData(currentCompany.id);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to set default company', err);
      alert('Failed to set default company.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCompany = async () => {
    if (companies.length <= 1) {
      alert('You cannot delete the only remaining company. You must have at least one company.');
      return;
    }

    if (!confirm(`Are you sure you want to delete the company "${currentCompany.company_name}"?`)) {
      return;
    }

    try {
      setSaving(true);
      await db.deleteCompany(currentCompany.id);
      await loadCompaniesData();
    } catch (err: any) {
      console.error('Failed to delete company', err);
      alert(err.message || 'Failed to delete company.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim()) return;

    try {
      setAddingCompany(true);
      const newComp = await db.saveCompany({
        company_name: newCompanyName.trim(),
        company_email: '',
        company_phone: '',
        company_address: '',
        tax_id: '',
        logo_url: '',
        bank_name: '',
        bank_account_no: '',
        bank_ifsc: '',
        account_holder: '',
        bank_branch: '',
        gpay_number: '',
        default_terms_invoice: '1. Please pay within 30 days of invoice issue date.\n2. Payment can be made via Bank Transfer or UPI details listed below.',
        default_terms_quotation: '1. Quotation is valid for 30 days from date of issue.\n2. 50% advance payment required upon order confirmation.',
        is_default: newCompanyIsDefault
      });

      setShowAddModal(false);
      setNewCompanyName('');
      setNewCompanyIsDefault(false);
      await loadCompaniesData(newComp.id);
    } catch (err) {
      console.error('Failed to create new company', err);
      alert('Failed to create company.');
    } finally {
      setAddingCompany(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-slate-50 min-h-screen">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
          <p className="text-slate-500 font-medium text-sm">Loading company settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 lg:p-8 space-y-8 bg-slate-50">
      
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center">
            Company & Branding Management
            <Sparkles className="h-5 w-5 text-indigo-500 ml-2.5 animate-pulse" />
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your companies, switch issuing entities for invoices & quotations, and configure bank details.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 hover:-translate-y-0.5 cursor-pointer"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add New Company
        </button>
      </div>

      {/* Companies Switcher Tabs */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center space-x-2 overflow-x-auto py-1 max-w-full">
            {companies.map((comp) => {
              const isSelected = comp.id === activeCompanyId;
              return (
                <button
                  key={comp.id}
                  onClick={() => handleSelectCompany(comp)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 whitespace-nowrap border ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/20'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <Building className={`h-3.5 w-3.5 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                  <span>{comp.company_name || 'Unnamed Company'}</span>
                  {comp.is_default && (
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                      isSelected ? 'bg-indigo-700 text-indigo-100' : 'bg-amber-100 text-amber-800'
                    }`}>
                      Default
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center space-x-2">
            {!currentCompany.is_default && (
              <button
                type="button"
                onClick={handleSetDefault}
                disabled={saving}
                className="inline-flex items-center px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                title="Set as Default Company for new documents"
              >
                <Star className="h-3.5 w-3.5 mr-1 fill-amber-500 text-amber-500" />
                Make Default
              </button>
            )}

            {companies.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteCompany}
                disabled={saving}
                className="inline-flex items-center px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                title="Delete this company"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" />
                Delete Company
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Company Profile Editor Form */}
      <div className="max-w-4xl bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Section 1: Company Profile */}
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h2 className="text-base font-bold text-slate-800 flex items-center">
                <Building className="h-5 w-5 mr-2 text-indigo-500" />
                Company Details: <span className="ml-1.5 text-indigo-600 font-extrabold">{currentCompany.company_name}</span>
              </h2>
              {currentCompany.is_default ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Star className="h-3.5 w-3.5 mr-1 fill-amber-500 text-amber-500" />
                  Default Issuing Company
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  name="company_name"
                  value={currentCompany.company_name}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Tax ID / GSTIN</label>
                <input
                  type="text"
                  name="tax_id"
                  placeholder="e.g. 32AAAAA0000A1Z5"
                  value={currentCompany.tax_id || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-mono uppercase"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Official Email</label>
                <input
                  type="email"
                  name="company_email"
                  placeholder="billing@company.com"
                  value={currentCompany.company_email || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Contact Phone</label>
                <input
                  type="text"
                  name="company_phone"
                  placeholder="+91 98765 43210"
                  value={currentCompany.company_phone || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Registered Address</label>
                <textarea
                  rows={2.5}
                  name="company_address"
                  placeholder="Suite 404, Business Hub, Calicut, Kerala"
                  value={currentCompany.company_address || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all resize-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Branding & Logo */}
          <div className="border-t border-slate-100 pt-6">
            <h2 className="text-base font-bold text-slate-800 flex items-center mb-4">
              <Upload className="h-5 w-5 mr-2 text-indigo-500" />
              Branding & Logo
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {/* Logo Preview */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[160px] text-center relative group">
                {currentCompany.logo_url ? (
                  <>
                    <img 
                      src={currentCompany.logo_url} 
                      alt="Company Logo Preview" 
                      className="max-h-24 max-w-full object-contain drop-shadow-sm mb-2"
                    />
                    <button
                      type="button"
                      onClick={handleClearLogo}
                      className="absolute top-2 right-2 p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
                      title="Remove Logo"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <span className="text-[11px] font-semibold text-slate-400">Current Logo Preview</span>
                  </>
                ) : (
                  <div className="text-slate-400 flex flex-col items-center">
                    <Building className="h-10 w-10 mb-2 stroke-[1.5]" />
                    <span className="text-xs font-semibold">No logo uploaded</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Company name will display in text</span>
                  </div>
                )}
              </div>

              {/* Upload Controls */}
              <div className="md:col-span-2 space-y-3">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Upload High-Res Logo (PNG, JPG, SVG)
                </label>
                <div className="flex items-center space-x-3">
                  <label className="cursor-pointer inline-flex items-center px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors border border-slate-200">
                    <Upload className="h-4 w-4 mr-1.5 text-slate-500" />
                    Browse Image
                    <input 
                      type="file" 
                      accept="image/png, image/jpeg, image/webp, image/svg+xml" 
                      onChange={handleLogoUpload}
                      className="hidden" 
                    />
                  </label>
                  {currentCompany.logo_url && (
                    <button
                      type="button"
                      onClick={handleClearLogo}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                    >
                      Remove Logo
                    </button>
                  )}
                </div>
                
                {logoError ? (
                  <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 p-2 rounded-lg">
                    {logoError}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Recommended: Transparent PNG or SVG around 400x120px. Max size 1MB. This logo will appear at the header of all invoices, estimates, and PDF documents.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Bank Details */}
          <div className="border-t border-slate-100 pt-6">
            <h2 className="text-base font-bold text-slate-800 flex items-center mb-4">
              <CreditCard className="h-5 w-5 mr-2 text-indigo-500" />
              Receiving Bank & Payment Details
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Account Holder Name</label>
                <input
                  type="text"
                  name="account_holder"
                  placeholder="e.g. SAMASTHA GRAPH"
                  value={currentCompany.account_holder || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-semibold"
                />
              </div>
              
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Bank Name</label>
                <input
                  type="text"
                  name="bank_name"
                  placeholder="e.g. Federal Bank / State Bank of India"
                  value={currentCompany.bank_name || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Account Number</label>
                <input
                  type="text"
                  name="bank_account_no"
                  placeholder="e.g. 10293847561029"
                  value={currentCompany.bank_account_no || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">IFSC / Routing Code</label>
                <input
                  type="text"
                  name="bank_ifsc"
                  placeholder="e.g. FDRL0001234"
                  value={currentCompany.bank_ifsc || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-mono uppercase"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Branch Name</label>
                <input
                  type="text"
                  name="bank_branch"
                  placeholder="e.g. Kozhikode Main Branch"
                  value={currentCompany.bank_branch || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">GPay / UPI Number</label>
                <input
                  type="text"
                  name="gpay_number"
                  placeholder="e.g. 9876543210 or samastha@upi"
                  value={currentCompany.gpay_number || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Default Terms & Instructions */}
          <div className="border-t border-slate-100 pt-6">
            <h2 className="text-base font-bold text-slate-800 flex items-center mb-4">
              <FileText className="h-5 w-5 mr-2 text-indigo-500" />
              Default Terms & Instructions
            </h2>
            
            <div className="space-y-6">
              {/* Invoice Terms */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center">
                    <FileText className="h-3.5 w-3.5 mr-1 text-indigo-500" />
                    Default Invoice Terms & Instructions
                  </label>
                  <button
                    type="button"
                    onClick={() => setCurrentCompany(prev => ({
                      ...prev,
                      default_terms_invoice: '1. Please pay within 30 days of invoice issue date.\n2. Payment can be made via Bank Transfer or UPI details listed below.\n3. Late payments may attract standard commercial interest.'
                    }))}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 mr-1" />
                    Reset Default
                  </button>
                </div>
                <textarea
                  rows={4}
                  name="default_terms_invoice"
                  placeholder="e.g. 1. Please pay within 30 days."
                  value={currentCompany.default_terms_invoice || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-mono leading-relaxed resize-none"
                />
              </div>

              {/* Quotation Terms */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center">
                    <FileSpreadsheet className="h-3.5 w-3.5 mr-1 text-amber-500" />
                    Default Quotation / Estimate Terms
                  </label>
                  <button
                    type="button"
                    onClick={() => setCurrentCompany(prev => ({
                      ...prev,
                      default_terms_quotation: '1. Quotation is valid for 30 days from date of issue.\n2. 50% advance payment required upon order confirmation.\n3. Delivery and execution schedule starts upon receipt of advance.'
                    }))}
                    className="text-[11px] font-bold text-amber-600 hover:text-amber-800 flex items-center hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 mr-1" />
                    Reset Default
                  </button>
                </div>
                <textarea
                  rows={4}
                  name="default_terms_quotation"
                  placeholder="e.g. 1. Quotation valid for 30 days."
                  value={currentCompany.default_terms_quotation || ''}
                  onChange={handleChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all font-mono leading-relaxed resize-none"
                />
              </div>
            </div>
          </div>

          {/* 4. Overview Portal & Access Security */}
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
              <span className="font-bold text-slate-800 text-sm flex items-center">
                <ShieldCheck className="h-4 w-4 mr-2 text-indigo-600" />
                Executive Overview Portal & Access Security
              </span>
              <a
                href="/overview"
                target="_blank"
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center hover:underline"
              >
                Open Overview Portal
                <ExternalLink className="h-3.5 w-3.5 ml-1" />
              </a>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Provide a dedicated standalone dashboard for authorized executives to monitor <strong>Total Revenue</strong>, <strong>Pending Collections</strong>, <strong>Total Invoiced</strong>, and the <strong>Quotation Pipeline</strong> without giving them edit, delete, or management permissions.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5 flex items-center">
                    <Lock className="h-3.5 w-3.5 mr-1 text-slate-400" />
                    Overview Access PIN (Optional)
                  </label>
                  <input
                    type="password"
                    name="viewer_pin"
                    maxLength={8}
                    placeholder="e.g. 4-digit PIN (leave blank for open access)"
                    value={currentCompany.viewer_pin || ''}
                    onChange={handleChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 font-mono tracking-widest focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    If set, the executive must enter this PIN code before viewing the overview.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5 flex items-center">
                    <Globe className="h-3.5 w-3.5 mr-1 text-slate-400" />
                    Overview Portal URL
                  </label>
                  <div className="flex">
                    <input
                      type="text"
                      readOnly
                      value={typeof window !== 'undefined' ? `${window.location.origin}/overview` : '/overview'}
                      className="flex-1 bg-slate-100 border border-slate-200 rounded-l-xl px-3.5 py-2.5 text-xs text-slate-600 font-mono select-all focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = typeof window !== 'undefined' ? `${window.location.origin}/overview` : '/overview';
                        navigator.clipboard.writeText(url);
                        alert('Overview Portal URL copied to clipboard!');
                      }}
                      className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-r-xl transition-colors cursor-pointer flex items-center"
                    >
                      <Copy className="h-3.5 w-3.5 mr-1" />
                      Copy
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Share this private link with the specific person. You can hide individual invoices at any time from the Documents page.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Submit block */}
          <div className="border-t border-slate-100 pt-6 flex items-center justify-end gap-3">
            {saveSuccess && (
              <span className="text-xs text-emerald-600 font-bold bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-lg animate-fade-in flex items-center">
                <Check className="h-3.5 w-3.5 mr-1" />
                Company settings saved successfully!
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-all flex items-center shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:translate-y-0"
            >
              <Save className="h-4.5 w-4.5 mr-1.5" />
              {saving ? 'Saving...' : 'Save Company Settings'}
            </button>
          </div>

        </form>
      </div>

      {/* Add Company Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <span className="font-extrabold text-sm uppercase tracking-wider flex items-center">
                <Building className="h-4 w-4 mr-2 text-indigo-400" />
                Add New Company
              </span>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateCompany} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Company Registered Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Edufy Media Private Limited"
                  value={newCompanyName}
                  onChange={e => setNewCompanyName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 transition-colors font-semibold"
                />
              </div>
              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="newCompanyIsDefault"
                  checked={newCompanyIsDefault}
                  onChange={e => setNewCompanyIsDefault(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <label htmlFor="newCompanyIsDefault" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                  Set as Default Issuing Company
                </label>
              </div>
              <p className="text-[11px] text-slate-400">
                You can configure logo, bank account numbers, tax ID, and billing details once created.
              </p>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 bg-white text-slate-600 text-sm font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingCompany}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {addingCompany ? 'Creating...' : 'Create Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
