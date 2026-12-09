'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, UserPlus, Info, Save, Settings as SettingsIcon, CreditCard, Building, Eye, EyeOff } from 'lucide-react';
import { Client, Invoice, InvoiceItem, DocumentType, InvoiceStatus, CompanySettings } from '@/types';
import { db } from '@/lib/db';
import { calculateTotals } from '@/lib/utils';
import Link from 'next/link';

interface InvoiceFormProps {
  formData: Omit<Invoice, 'id' | 'created_at'> & { items: Omit<InvoiceItem, 'id' | 'invoice_id'>[] };
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  onSave: (status: InvoiceStatus) => Promise<void>;
  isSaving: boolean;
  companies?: CompanySettings[];
  onCompanyChange?: (company: CompanySettings) => void;
}

export default function InvoiceForm({ formData, setFormData, onSave, isSaving, companies: initialCompanies, onCompanyChange }: InvoiceFormProps) {
  const [clients, setClients] = useState<Client[]>([]);
  const [companies, setCompanies] = useState<CompanySettings[]>(initialCompanies || []);
  const [showAddClientModal, setShowAddClientModal] = useState(false);
  const [newClient, setNewClient] = useState({
    name: '',
    slug: '',
    email: '',
    phone: '',
    address: ''
  });
  const [creatingClient, setCreatingClient] = useState(false);

  const [catalogItems, setCatalogItems] = useState<{ description: string, unit_price: number, tax_rate: number, discount_rate: number }[]>([]);
  const [focusedRowIdx, setFocusedRowIdx] = useState<number | null>(null);
  const eventDaysRef = React.useRef<number>(1);

  // Load clients, companies, and catalog on mount
  useEffect(() => {
    async function loadData() {
      try {
        const [clientList, catalogList] = await Promise.all([
          db.getClients(),
          db.getCatalogItems()
        ]);
        setClients(clientList);
        setCatalogItems(catalogList);

        if (!initialCompanies || initialCompanies.length === 0) {
          const companyList = await db.getCompanies();
          setCompanies(companyList);
        }
      } catch (err) {
        console.error('Failed to load clients, companies, or catalog items', err);
      }
    }
    loadData();
  }, [initialCompanies]);

  // Keep companies in sync if prop changes
  useEffect(() => {
    if (initialCompanies && initialCompanies.length > 0) {
      setCompanies(initialCompanies);
    }
  }, [initialCompanies]);

  // Update totals whenever items change
  useEffect(() => {
    const { items, subtotal, tax_total, discount_total, grand_total } = calculateTotals(formData.items, formData.tax_enabled !== false);
    
    // Simple check to prevent infinite loop
    const totalsMatch = 
      formData.subtotal === subtotal &&
      formData.tax_total === tax_total &&
      formData.discount_total === discount_total &&
      formData.grand_total === grand_total;

    if (!totalsMatch) {
      setFormData((prev: any) => ({
        ...prev,
        subtotal,
        tax_total,
        discount_total,
        grand_total
      }));
    }
  }, [formData.items, formData.tax_enabled, setFormData, formData.subtotal, formData.tax_total, formData.discount_total, formData.grand_total]);

  // Handle document type toggle
  const handleDocTypeChange = (type: DocumentType) => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const prefix = type === 'invoice' ? 'INV' : 'QTN';
    const year = new Date().getFullYear();
    const docNumber = `${prefix}-${year}-${randomNum}`;
    
    // set due date default (30 days for invoice, 15 days for quote)
    const offsetDays = type === 'invoice' ? 30 : 15;
    const due = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    setFormData((prev: any) => ({
      ...prev,
      document_type: type,
      document_number: docNumber,
      due_date: due
    }));
  };

  // Handle client selection
  const handleClientChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData((prev: any) => ({
      ...prev,
      client_id: e.target.value
    }));
  };

  // Handle issuing company selection
  const handleCompanyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const compId = e.target.value;
    const selectedComp = companies.find(c => c.id === compId);
    
    setFormData((prev: any) => ({
      ...prev,
      company_id: compId
    }));

    if (selectedComp && onCompanyChange) {
      onCompanyChange(selectedComp);
    }
  };

  // Add new item row
  const addItem = () => {
    setFormData((prev: any) => ({
      ...prev,
      items: [
        ...prev.items,
        { description: '', quantity: 1, unit_price: 0, tax_rate: 18, discount_rate: 0, total: 0 }
      ]
    }));
  };

  const handleEventDurationChange = (newDays: number) => {
    if (!newDays || newDays < 1) return;
    const oldDays = eventDaysRef.current || 1;
    eventDaysRef.current = newDays;
    const label = `${newDays} ${newDays === 1 ? 'Day' : 'Days'}`;
    const factor = newDays / oldDays;

    setFormData((prev: any) => {
      const currentDesc = (prev.project_description || '')
        .replace(/\s*\|?\s*Event Duration:\s*\d+\s*Days?/gi, '')
        .trim();
      const tag = `Event Duration: ${label}`;
      const nextDesc = currentDesc ? `${currentDesc} | ${tag}` : tag;

      let subtotal = 0;
      let taxTotal = 0;
      let discountTotal = 0;

      const updatedItems = (prev.items || []).map((item: any) => {
        const qty = Number(item.quantity) || 0;
        const scaledPrice = Math.round(((Number(item.unit_price) || 0) * factor) * 100) / 100;
        const tax = prev.tax_enabled !== false ? (Number(item.tax_rate) || 0) : 0;
        const disc = Number(item.discount_rate) || 0;

        const baseAmount = qty * scaledPrice;
        const discountAmount = baseAmount * (disc / 100);
        const taxableAmount = baseAmount - discountAmount;
        const taxAmount = taxableAmount * (tax / 100);
        const itemTotal = taxableAmount + taxAmount;

        subtotal += baseAmount;
        discountTotal += discountAmount;
        taxTotal += taxAmount;

        return {
          ...item,
          unit_price: scaledPrice,
          total: itemTotal,
        };
      });

      const grandTotal = subtotal - discountTotal + taxTotal;

      return {
        ...prev,
        project_description: nextDesc,
        items: updatedItems,
        subtotal,
        discount_total: discountTotal,
        tax_total: taxTotal,
        grand_total: grandTotal,
      };
    });
  };

  // Remove item row
  const removeItem = (index: number) => {
    if (formData.items.length === 1) return; // Keep at least one
    const updated = [...formData.items];
    updated.splice(index, 1);
    setFormData((prev: any) => ({
      ...prev,
      items: updated
    }));
  };

  // Handle item input change
  const handleItemChange = (index: number, field: keyof Omit<InvoiceItem, 'id' | 'invoice_id'>, value: any) => {
    const updated = [...formData.items];
    
    // Type casting depending on fields
    if (field === 'description') {
      updated[index][field] = value;
    } else {
      updated[index][field] = Number(value) || 0;
    }

    // Calculate item total
    const item = updated[index];
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    const tax = (formData.tax_enabled !== false) ? (Number(item.tax_rate) || 0) : 0;
    const disc = Number(item.discount_rate) || 0;

    const baseAmount = qty * price;
    const discountAmount = baseAmount * (disc / 100);
    const taxableAmount = baseAmount - discountAmount;
    const taxAmount = taxableAmount * (tax / 100);
    const total = taxableAmount + taxAmount;
    
    updated[index].total = Number(total.toFixed(2));

    setFormData((prev: any) => ({
      ...prev,
      items: updated
    }));
  };

  // Save new client
  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.name.trim()) return;

    try {
      setCreatingClient(true);
      const savedClient = await db.saveClient(newClient);
      setClients(prev => [...prev, savedClient]);
      setFormData((prev: any) => ({
        ...prev,
        client_id: savedClient.id
      }));
      setShowAddClientModal(false);
      setNewClient({ name: '', slug: '', email: '', phone: '', address: '' });
    } catch (err) {
      console.error('Failed to create client', err);
    } finally {
      setCreatingClient(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-6">
      
      {/* 1. Document Toggle */}
      <div>
        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2.5">Document Type</label>
        <div className="grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => handleDocTypeChange('invoice')}
            className={`py-3 px-4 rounded-xl border text-sm font-bold flex flex-col items-center justify-center transition-all cursor-pointer ${
              formData.document_type === 'invoice'
                ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-sm shadow-indigo-500/10'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span className="text-base">Invoice</span>
            <span className="text-[10px] opacity-75 font-semibold mt-0.5">Generate bill for payment</span>
          </button>
          <button
            type="button"
            onClick={() => handleDocTypeChange('quotation')}
            className={`py-3 px-4 rounded-xl border text-sm font-bold flex flex-col items-center justify-center transition-all cursor-pointer ${
              formData.document_type === 'quotation'
                ? 'bg-amber-50 border-amber-500 text-amber-700 shadow-sm shadow-amber-500/10'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span className="text-base">Quotation / Estimate</span>
            <span className="text-[10px] opacity-75 font-semibold mt-0.5">Price quote for bidding</span>
          </button>
        </div>
      </div>

      {/* Configuration Switches: Tax, Bank Details, and Viewer Access */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Tax Switch */}
        <div className="flex items-center justify-between p-3.5 bg-slate-50/70 border border-slate-200/70 rounded-2xl">
          <div className="space-y-0.5 pr-3">
            <h3 className="text-xs font-bold text-slate-800">Apply Tax (GST/VAT)</h3>
            <p className="text-[10px] text-slate-400 font-medium">Calculate tax rates on items</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input 
              type="checkbox" 
              checked={formData.tax_enabled !== false}
              onChange={(e) => setFormData((prev: any) => ({ ...prev, tax_enabled: e.target.checked }))}
              className="sr-only peer" 
            />
            <div className="w-10 h-5.5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-indigo-600"></div>
          </label>
        </div>

        {/* Bank Details Switch */}
        <div className="flex items-center justify-between p-3.5 bg-slate-50/70 border border-slate-200/70 rounded-2xl">
          <div className="space-y-0.5 pr-3">
            <h3 className="text-xs font-bold text-slate-800 flex items-center">
              <CreditCard className="h-3.5 w-3.5 mr-1.5 text-indigo-500" />
              Receiving Bank Details
            </h3>
            <p className="text-[10px] text-slate-400 font-medium">
              {formData.show_bank_details !== false ? 'Shown on PDF & Preview' : 'Hidden from PDF & Preview'}
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input 
              type="checkbox" 
              checked={formData.show_bank_details !== false}
              onChange={(e) => setFormData((prev: any) => ({ ...prev, show_bank_details: e.target.checked }))}
              className="sr-only peer" 
            />
            <div className="w-10 h-5.5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-indigo-600"></div>
          </label>
        </div>

        {/* Overview Access Switch */}
        <div className="flex items-center justify-between p-3.5 bg-slate-50/70 border border-slate-200/70 rounded-2xl">
          <div className="space-y-0.5 pr-3">
            <h3 className="text-xs font-bold text-slate-800 flex items-center">
              {formData.is_hidden_from_viewer ? (
                <EyeOff className="h-3.5 w-3.5 mr-1.5 text-amber-500" />
              ) : (
                <Eye className="h-3.5 w-3.5 mr-1.5 text-emerald-500" />
              )}
              Overview Access
            </h3>
            <p className="text-[10px] text-slate-400 font-medium">
              {formData.is_hidden_from_viewer ? 'Hidden from Overview Portal' : 'Visible in Overview Portal'}
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input 
              type="checkbox" 
              checked={!formData.is_hidden_from_viewer}
              onChange={(e) => setFormData((prev: any) => ({ ...prev, is_hidden_from_viewer: !e.target.checked }))}
              className="sr-only peer" 
            />
            <div className="w-10 h-5.5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-emerald-600"></div>
          </label>
        </div>
      </div>

      {/* 2. Metadata: Doc Number & Dates */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-100 pt-5">
        <div>
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Document Number</label>
          <input
            type="text"
            value={formData.document_number}
            onChange={(e) => setFormData((prev: any) => ({ ...prev, document_number: e.target.value }))}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Issue Date</label>
          <input
            type="date"
            value={formData.issue_date}
            onChange={(e) => setFormData((prev: any) => ({ ...prev, issue_date: e.target.value }))}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
            {formData.document_type === 'invoice' ? 'Due Date' : 'Valid Until'}
          </label>
          <input
            type="date"
            value={formData.due_date}
            onChange={(e) => setFormData((prev: any) => ({ ...prev, due_date: e.target.value }))}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>
      </div>

      {/* Issuing Company Selector section */}
      <div className="border-t border-slate-100 pt-5">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block flex items-center">
            <Building className="h-3.5 w-3.5 mr-1 text-indigo-500" />
            Issuing Company Profile
          </label>
          <Link
            href="/settings"
            className="text-xs text-indigo-600 hover:text-indigo-700 font-bold transition-colors inline-flex items-center"
            target="_blank"
          >
            + Manage Companies
          </Link>
        </div>
        <select
          value={formData.company_id || ''}
          onChange={handleCompanyChange}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
        >
          {companies.map(comp => (
            <option key={comp.id} value={comp.id}>
              {comp.company_name} {comp.is_default ? '(Default)' : ''}
            </option>
          ))}
        </select>
        <p className="text-[10px] text-slate-400 mt-1">
          Select which company branding, logo, and bank account to print on this document.
        </p>
      </div>

      {/* 3. Client Selector section */}
      <div className="border-t border-slate-100 pt-5">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Client Details</label>
          <button
            type="button"
            onClick={() => setShowAddClientModal(true)}
            className="inline-flex items-center text-xs text-indigo-600 hover:text-indigo-700 font-bold transition-colors cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5 mr-1" />
            Create Client
          </button>
        </div>
        <select
          value={formData.client_id}
          onChange={handleClientChange}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
        >
          <option value="">-- Choose a Client --</option>
          {clients.map(client => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
      </div>

      {/* Program / Project Description section */}
      <div className="border-t border-slate-100 pt-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Program / Project Description</label>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">Event Duration:</span>
            {[1, 2, 3, 4, 5].map((days) => {
              const label = `${days} ${days === 1 ? 'Day' : 'Days'}`;
              const isActive = (formData.project_description || '').includes(`Event Duration: ${label}`);
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => handleEventDurationChange(days)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600'
                  }`}
                >
                  {label}
                </button>
              );
            })}
            <input
              type="number"
              min={1}
              placeholder="Days"
              onChange={(e) => {
                const days = parseInt(e.target.value, 10);
                if (days && days >= 1) handleEventDurationChange(days);
              }}
              className="w-16 px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
        <textarea
          rows={2}
          placeholder="e.g. Scope of deliverables, coaching package duration, or project billing summary..."
          value={formData.project_description || ''}
          onChange={(e) => setFormData((prev: any) => ({ ...prev, project_description: e.target.value }))}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
        />
      </div>

      {/* 4. Dynamic Itemized List */}
      <div className="border-t border-slate-100 pt-5 space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Line Items</label>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add Row
          </button>
        </div>

        {/* Items Table container */}
        <div className="space-y-4.5">
          {formData.items.map((item, idx) => (
            <div 
              key={idx} 
              className="bg-slate-50 border border-slate-150 rounded-xl p-4.5 space-y-3 relative group"
            >
              <button
                type="button"
                onClick={() => removeItem(idx)}
                disabled={formData.items.length === 1}
                className="absolute top-4 right-4 text-slate-400 hover:text-rose-600 disabled:opacity-30 disabled:hover:text-slate-400 p-1 rounded-md hover:bg-rose-50/50 transition-all cursor-pointer"
              >
                <Trash2 className="h-4.5 w-4.5" />
              </button>

              {/* Row description & Autofill Autocomplete */}
              <div className="space-y-1.5 relative">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Item Description</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Detailed consulting services, branding designs, custom development milestones..."
                  value={item.description}
                  onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                  onFocus={() => setFocusedRowIdx(idx)}
                  onBlur={() => setTimeout(() => setFocusedRowIdx(null), 250)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-800 font-semibold focus:outline-none focus:border-indigo-500 transition-all resize-none"
                />
                
                {/* Floating Autocomplete Suggestions Dropdown */}
                {focusedRowIdx === idx && catalogItems.length > 0 && (
                  <div className="absolute left-0 right-0 top-[100%] mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-48 overflow-y-auto divide-y divide-slate-100 animate-in fade-in duration-100">
                    {catalogItems
                      .filter(c => {
                        const q = item.description.trim().toLowerCase();
                        if (!q) return true; // Show all if empty
                        return c.description.toLowerCase().includes(q);
                      })
                      .slice(0, 6) // Show top 6 matches
                      .map((s, sidx) => (
                        <div
                          key={sidx}
                          onMouseDown={() => {
                            handleItemChange(idx, 'description', s.description);
                            handleItemChange(idx, 'unit_price', s.unit_price);
                            handleItemChange(idx, 'tax_rate', s.tax_rate);
                            handleItemChange(idx, 'discount_rate', s.discount_rate);
                            setFocusedRowIdx(null);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 text-xs text-slate-700 font-semibold flex items-center justify-between cursor-pointer transition-all"
                        >
                          <span className="truncate pr-4">{s.description}</span>
                          <span className="text-indigo-600 font-extrabold flex-shrink-0">
                            ₹{s.unit_price.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    {catalogItems.filter(c => c.description.toLowerCase().includes(item.description.trim().toLowerCase())).length === 0 && (
                      <div className="px-4 py-2.5 text-[10px] text-slate-400 font-bold bg-slate-50 italic">
                        New item. Continue typing to save.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Grid values */}
              <div className={`grid grid-cols-2 ${formData.tax_enabled !== false ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={item.quantity === 0 ? '' : item.quantity}
                    onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-800 font-bold focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Unit Price</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={item.unit_price === 0 ? '' : item.unit_price}
                    onChange={(e) => handleItemChange(idx, 'unit_price', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-800 font-bold focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                {formData.tax_enabled !== false && (
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Tax (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={item.tax_rate}
                      onChange={(e) => handleItemChange(idx, 'tax_rate', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-800 font-bold focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                )}
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={item.discount_rate}
                    onChange={(e) => handleItemChange(idx, 'discount_rate', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-800 font-bold focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4.5 Advance Payment / Deposit */}
      <div className="border-t border-slate-100 pt-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Advance Payment (Paid Amount)</label>
            <div className="relative rounded-lg shadow-sm">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-slate-400 text-sm">Rs.</span>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={formData.advance_payment || ''}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setFormData((prev: any) => ({ ...prev, advance_payment: val }));
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">If client has made a partial deposit or advance, enter it here to calculate Balance Due.</p>
          </div>
          <div className="flex flex-col justify-center md:items-end">
            <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">Grand Total: Rs. {Number(formData.grand_total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
            <div className="text-lg text-emerald-600 font-extrabold mt-1">
              Balance Due: Rs. {Number((formData.grand_total || 0) - (formData.advance_payment || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Notes & Terms */}
      <div className="border-t border-slate-100 pt-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Terms, Conditions & Instructions
            </label>
            <span className="text-[11px] text-slate-400 font-medium">
              Printed on the bottom-left of the PDF alongside bank account details.
            </span>
          </div>
          <Link
            href="/settings"
            target="_blank"
            className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center hover:underline cursor-pointer"
          >
            <SettingsIcon className="h-3 w-3 mr-1" />
            Edit Company Defaults
          </Link>
        </div>

        {/* Preset Quick Actions */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Presets:</span>
          <button
            type="button"
            onClick={async () => {
              try {
                const s = await db.getSettings();
                const terms = formData.document_type === 'invoice' 
                  ? (s.default_terms_invoice || '1. Please pay within 30 days of invoice issue date.\n2. Payment can be made via Bank Transfer or UPI details listed below.\n3. Late payments may attract standard commercial interest.')
                  : (s.default_terms_quotation || '1. Quotation is valid for 30 days from date of issue.\n2. 50% advance payment required upon order confirmation.\n3. Delivery and execution schedule starts upon receipt of advance.');
                setFormData((prev: any) => ({ ...prev, notes: terms }));
              } catch (e) {
                console.error(e);
              }
            }}
            className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold rounded-lg border border-indigo-100/80 transition-colors cursor-pointer"
          >
            Load Saved Defaults
          </button>
          <button
            type="button"
            onClick={() => setFormData((prev: any) => ({
              ...prev,
              notes: '1. Payment due within 30 days of invoice date (Net 30).\n2. Remit payment to bank account details specified below.\n3. Include invoice number in payment reference.'
            }))}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 transition-colors cursor-pointer"
          >
            Net 30 Days
          </button>
          <button
            type="button"
            onClick={() => setFormData((prev: any) => ({
              ...prev,
              notes: '1. 50% advance payment required upon booking/order confirmation.\n2. Remaining 50% balance payable upon project completion/delivery.\n3. All taxes as applicable.'
            }))}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 transition-colors cursor-pointer"
          >
            50% Advance & Balance
          </button>
          <button
            type="button"
            onClick={() => setFormData((prev: any) => ({
              ...prev,
              notes: '1. Quotation is valid for 30 days from issue date.\n2. Prices are subject to confirmation upon final site inspection.\n3. Standard warranty of 1 year applies on all deliverables.'
            }))}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 transition-colors cursor-pointer"
          >
            Quotation (30 Days)
          </button>
          <button
            type="button"
            onClick={() => setFormData((prev: any) => ({
              ...prev,
              notes: '1. Rented equipment must be returned in original condition.\n2. Security deposit refunded upon safe return inspection.\n3. Daily rental rates apply for overdue periods.'
            }))}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 transition-colors cursor-pointer"
          >
            Rental Terms
          </button>
          {formData.notes && (
            <button
              type="button"
              onClick={() => setFormData((prev: any) => ({ ...prev, notes: '' }))}
              className="px-2 py-1 text-slate-400 hover:text-rose-600 text-[11px] font-semibold hover:underline cursor-pointer ml-auto"
            >
              Clear
            </button>
          )}
        </div>

        <textarea
          rows={4}
          placeholder="e.g. 1. Please pay within 30 days.&#10;2. Goods once delivered are not returnable.&#10;3. Bank details and UPI listed below."
          value={formData.notes || ''}
          onChange={(e) => setFormData((prev: any) => ({ ...prev, notes: e.target.value }))}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono text-xs leading-relaxed"
        ></textarea>
      </div>

      {/* 6. Form Footer Actions */}
      <div className="border-t border-slate-100 pt-5 flex items-center justify-between">
        <span className="text-xs text-slate-400 font-medium inline-flex items-center">
          <Info className="h-4 w-4 mr-1 text-slate-400" />
          Real-time preview updates active
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onSave('draft')}
            disabled={isSaving || !formData.client_id}
            className="px-4 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => onSave(formData.document_type === 'invoice' ? 'unpaid' : 'sent')}
            disabled={isSaving || !formData.client_id}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-all flex items-center shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:shadow-none"
          >
            <Save className="h-4 w-4 mr-1.5" />
            {isSaving ? 'Saving...' : 'Finalize & Save'}
          </button>
        </div>
      </div>

      {/* Add Client Modal */}
      {showAddClientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <span className="font-extrabold text-sm uppercase tracking-wider">Create New Client Record</span>
              <button 
                type="button"
                onClick={() => setShowAddClientModal(false)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleCreateClient} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Client Name *</label>
                <input
                  type="text"
                  required
                  value={newClient.name}
                  onChange={e => {
                    const name = e.target.value;
                    setNewClient(prev => ({
                      ...prev,
                      name,
                      slug: prev.slug ? prev.slug : name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
                    }));
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Profile URL Slug</label>
                  <span className="text-[11px] text-slate-400 font-mono">/clients/{newClient.slug || 'slug'}</span>
                </div>
                <div className="flex items-center">
                  <span className="bg-slate-100 border border-r-0 border-slate-200 rounded-l-lg px-2.5 py-1.5 text-xs text-slate-500 font-mono">
                    /clients/
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. markaz"
                    value={newClient.slug}
                    onChange={e => setNewClient(prev => ({ ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-') }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-r-lg px-3 py-1.5 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={newClient.email}
                    onChange={e => setNewClient(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={newClient.phone}
                    onChange={e => setNewClient(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Billing Address</label>
                <textarea
                  rows={2.5}
                  value={newClient.address}
                  onChange={e => setNewClient(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-850 focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                ></textarea>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddClientModal(false)}
                  className="px-4 py-2 border border-slate-200 bg-white text-slate-600 text-sm font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingClient}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {creatingClient ? 'Adding...' : 'Save Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
