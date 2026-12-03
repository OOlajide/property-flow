import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  formatNaira,
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
  NIGERIAN_STATES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  TENANCY_STATUSES,
  VIEWING_STATUSES,
} from '../../lib/nigerianData';

export interface PortalDataBundle {
  properties: any[];
  landlords: any[];
  tenants: any[];
  tenancies: any[];
  enquiries: any[];
  viewings: any[];
  inspections: any[];
  maintenance: any[];
  contractors: any[];
  quotations: any[];
  expenses: any[];
  support: any[];
  communications: any[];
}

interface TabProps {
  data: PortalDataBundle;
  refresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

// ============================================================================
// PROPERTIES & LANDLORDS TAB
// ============================================================================
export function PropertiesLandlordsTab({ data, refresh, notify }: TabProps) {
  const { user, apiFetch } = useAuth();
  const canEdit = user?.role === 'Administrator' || user?.role === 'Property Manager';
  const [selectedPropId, setSelectedPropId] = useState<number | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [showPropForm, setShowPropForm] = useState(false);
  const [showLandlordForm, setShowLandlordForm] = useState(false);

  const [propForm, setPropForm] = useState({
    name: '',
    description: '',
    address: '',
    neighbourhood: 'Lekki',
    city: 'Lagos',
    state: 'Lagos',
    category: 'Residential',
    propertyType: 'Detached Duplex',
    bedrooms: 4,
    bathrooms: 4,
    rentalPrice: 14000000,
    rentalPeriod: 'Annual',
    cautionDeposit: 1000000,
    serviceCharge: 1200000,
    landlordId: '',
    status: 'Available',
    featuresText: '24/7 Power Supply, Borehole Water, Gated Security',
  });

  const [landlordForm, setLandlordForm] = useState({
    fullName: '',
    email: '',
    phone: '+234 ',
    address: '',
    city: 'Lagos',
    state: 'Lagos',
    managementAgreementRef: 'PMA-2026-NEW',
    managementFeePercent: 10,
  });

  const loadHistory = async (id: number) => {
    setSelectedPropId(id);
    try {
      const rows = await apiFetch<any[]>(`/api/properties/${id}/history`);
      setHistory(rows);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load history', true);
    }
  };

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/properties', {
        method: 'POST',
        body: JSON.stringify({
          ...propForm,
          bedrooms: Number(propForm.bedrooms),
          bathrooms: Number(propForm.bathrooms),
          rentalPrice: Number(propForm.rentalPrice),
          cautionDeposit: Number(propForm.cautionDeposit),
          serviceCharge: Number(propForm.serviceCharge),
          landlordId: propForm.landlordId ? Number(propForm.landlordId) : null,
          features: propForm.featuresText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      notify('Property added to verified portfolio.');
      setShowPropForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create property', true);
    }
  };

  const handleStatusChange = async (propId: number, status: string) => {
    try {
      await apiFetch(`/api/properties/${propId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Property status updated to ${status}.`);
      await refresh();
      if (selectedPropId === propId) await loadHistory(propId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const handleCreateLandlord = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/landlords', {
        method: 'POST',
        body: JSON.stringify({
          ...landlordForm,
          managementFeePercent: Number(landlordForm.managementFeePercent),
        }),
      });
      notify('Landlord record created.');
      setShowLandlordForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create landlord', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Properties &amp; Landlords</h2>
          <p className="text-xs text-slate-500">
            Verified portfolio inventory, NGN fee terms, landlord agreements, and activity logs.
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLandlordForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              {showLandlordForm ? 'Close Landlord Form' : 'Add Landlord'}
            </button>
            <button
              type="button"
              onClick={() => setShowPropForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white rounded-lg cursor-pointer"
            >
              {showPropForm ? 'Close Property Form' : 'Add Property'}
            </button>
          </div>
        )}
      </div>

      {showLandlordForm && canEdit && (
        <form
          onSubmit={handleCreateLandlord}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            required
            placeholder="Landlord Full Name"
            value={landlordForm.fullName}
            onChange={(e) => setLandlordForm({ ...landlordForm, fullName: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={landlordForm.email}
            onChange={(e) => setLandlordForm({ ...landlordForm, email: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Phone (+234...)"
            value={landlordForm.phone}
            onChange={(e) => setLandlordForm({ ...landlordForm, phone: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Address"
            value={landlordForm.address}
            onChange={(e) => setLandlordForm({ ...landlordForm, address: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="City"
            value={landlordForm.city}
            onChange={(e) => setLandlordForm({ ...landlordForm, city: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={landlordForm.state}
            onChange={(e) => setLandlordForm({ ...landlordForm, state: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {NIGERIAN_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Save Landlord
            </button>
          </div>
        </form>
      )}

      {showPropForm && canEdit && (
        <form
          onSubmit={handleCreateProperty}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            required
            placeholder="Property Name"
            value={propForm.name}
            onChange={(e) => setPropForm({ ...propForm, name: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Street Address"
            value={propForm.address}
            onChange={(e) => setPropForm({ ...propForm, address: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Neighbourhood (e.g. Lekki, Wuse)"
            value={propForm.neighbourhood}
            onChange={(e) => setPropForm({ ...propForm, neighbourhood: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="City"
            value={propForm.city}
            onChange={(e) => setPropForm({ ...propForm, city: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={propForm.state}
            onChange={(e) => setPropForm({ ...propForm, state: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {NIGERIAN_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={propForm.propertyType}
            onChange={(e) => setPropForm({ ...propForm, propertyType: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input
            required
            type="number"
            placeholder="Rent (₦ NGN)"
            value={propForm.rentalPrice}
            onChange={(e) => setPropForm({ ...propForm, rentalPrice: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
          />
          <select
            value={propForm.rentalPeriod}
            onChange={(e) => setPropForm({ ...propForm, rentalPeriod: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Annual">Annual</option>
            <option value="Monthly">Monthly</option>
          </select>
          <select
            value={propForm.landlordId}
            onChange={(e) => setPropForm({ ...propForm, landlordId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Assign Landlord...</option>
            {data.landlords.map((l) => (
              <option key={l.id} value={l.id}>{l.fullName}</option>
            ))}
          </select>
          <textarea
            required
            rows={2}
            placeholder="Description"
            value={propForm.description}
            onChange={(e) => setPropForm({ ...propForm, description: e.target.value })}
            className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Save Property
            </button>
          </div>
        </form>
      )}

      {/* Properties Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Reference</th>
              <th className="py-3 px-4">Property</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4">Landlord / Tenant</th>
              <th className="py-3 px-4 text-right">Rent (NGN)</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {data.properties.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">{p.reference}</td>
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900">{p.name}</div>
                  <div className="text-xs text-slate-500">{p.propertyType} · {p.bedrooms}B/{p.bathrooms}Ba</div>
                </td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  {p.neighbourhood}, {p.city} ({p.state})
                </td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  <div>Owner: {p.landlordName || 'Unassigned'}</div>
                  <div>Tenant: {p.currentTenantName || 'Vacant'}</div>
                </td>
                <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                  {formatNaira(p.rentalPrice)}
                  <div className="text-[11px] font-normal text-slate-500">{p.rentalPeriod}</div>
                </td>
                <td className="py-3 px-4">
                  {canEdit ? (
                    <select
                      value={p.status}
                      onChange={(e) => handleStatusChange(p.id, e.target.value)}
                      className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white"
                    >
                      {PROPERTY_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-800">{p.status}</span>
                  )}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => loadHistory(p.id)}
                    className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                  >
                    Activity Log
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Property Activity History */}
      {selectedPropId && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Property Activity &amp; Maintenance History
            </h3>
            <button
              type="button"
              onClick={() => setSelectedPropId(null)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500">No activity entries recorded for this property yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.map((h) => (
                <div key={h.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{h.activityType}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-700">{h.summary}</span>
                    {h.details && <div className="text-slate-500 mt-0.5">{h.details}</div>}
                  </div>
                  <div className="text-slate-400 font-mono-tabular whitespace-nowrap shrink-0">
                    {h.actorName} · {new Date(h.createdAt).toLocaleDateString('en-NG')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Landlords Directory */}
      {data.landlords.length > 0 && (
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 mb-3">Landlord Directory</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.landlords.map((l) => (
              <div key={l.id} className="bg-white border border-slate-200 rounded-xl p-4 text-xs space-y-1.5">
                <div className="font-mono-tabular text-slate-400">{l.reference}</div>
                <div className="font-display text-sm font-semibold text-slate-900">{l.fullName}</div>
                <div className="text-slate-600">{l.email} · {l.phone}</div>
                <div className="text-slate-500">{l.address}, {l.city}</div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-slate-700">
                  <span>Agreement: {l.managementAgreementRef || 'Standard'}</span>
                  <span className="font-mono-tabular font-semibold">{l.properties?.length || 0} properties</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TENANTS & TENANCIES TAB
// ============================================================================
export function TenantsTenanciesTab({ data, refresh, notify }: TabProps) {
  const { user, apiFetch } = useAuth();
  const canEdit = user?.role === 'Administrator' || user?.role === 'Property Manager';
  const [showTenantForm, setShowTenantForm] = useState(false);
  const [showTenancyForm, setShowTenancyForm] = useState(false);

  const [tenantForm, setTenantForm] = useState({
    fullName: '',
    email: '',
    phone: '+234 ',
    emergencyContactName: '',
    emergencyContactPhone: '+234 ',
    employerOrBusiness: '',
  });

  const [tenancyForm, setTenancyForm] = useState({
    propertyId: '',
    tenantId: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    agreedRent: 15000000,
    rentalPeriod: 'Annual',
    agencyFee: 1500000,
    legalFee: 1500000,
    cautionDeposit: 1200000,
    serviceCharge: 1200000,
  });

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/tenants', { method: 'POST', body: JSON.stringify(tenantForm) });
      notify('Tenant registered.');
      setShowTenantForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to register tenant', true);
    }
  };

  const handleCreateTenancy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/tenancies', {
        method: 'POST',
        body: JSON.stringify({
          ...tenancyForm,
          propertyId: Number(tenancyForm.propertyId),
          tenantId: Number(tenancyForm.tenantId),
          agreedRent: Number(tenancyForm.agreedRent),
          agencyFee: Number(tenancyForm.agencyFee),
          legalFee: Number(tenancyForm.legalFee),
          cautionDeposit: Number(tenancyForm.cautionDeposit),
          serviceCharge: Number(tenancyForm.serviceCharge),
        }),
      });
      notify('Tenancy created and property marked Occupied.');
      setShowTenancyForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create tenancy', true);
    }
  };

  const handleTenancyStatus = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/tenancies/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      notify(`Tenancy status updated to ${status}.`);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Tenants &amp; Tenancies</h2>
          <p className="text-xs text-slate-500">
            Tenant profiles, emergency contacts, NGN lease terms, and expiry tracking.
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTenantForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white rounded-lg cursor-pointer"
            >
              {showTenantForm ? 'Close' : 'Register Tenant'}
            </button>
            <button
              type="button"
              onClick={() => setShowTenancyForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-lg cursor-pointer"
            >
              {showTenancyForm ? 'Close' : 'Assign Tenancy'}
            </button>
          </div>
        )}
      </div>

      {showTenantForm && canEdit && (
        <form
          onSubmit={handleCreateTenant}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            required
            placeholder="Tenant Full Name"
            value={tenantForm.fullName}
            onChange={(e) => setTenantForm({ ...tenantForm, fullName: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={tenantForm.email}
            onChange={(e) => setTenantForm({ ...tenantForm, email: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Phone (+234...)"
            value={tenantForm.phone}
            onChange={(e) => setTenantForm({ ...tenantForm, phone: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Emergency Contact Name"
            value={tenantForm.emergencyContactName}
            onChange={(e) => setTenantForm({ ...tenantForm, emergencyContactName: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Emergency Contact Phone (+234...)"
            value={tenantForm.emergencyContactPhone}
            onChange={(e) => setTenantForm({ ...tenantForm, emergencyContactPhone: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            placeholder="Employer / Business"
            value={tenantForm.employerOrBusiness}
            onChange={(e) => setTenantForm({ ...tenantForm, employerOrBusiness: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Save Tenant
            </button>
          </div>
        </form>
      )}

      {showTenancyForm && canEdit && (
        <form
          onSubmit={handleCreateTenancy}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <select
            required
            value={tenancyForm.propertyId}
            onChange={(e) => setTenancyForm({ ...tenancyForm, propertyId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Select Property...</option>
            {data.properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.status})</option>
            ))}
          </select>
          <select
            required
            value={tenancyForm.tenantId}
            onChange={(e) => setTenancyForm({ ...tenancyForm, tenantId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Select Tenant...</option>
            {data.tenants.map((t) => (
              <option key={t.id} value={t.id}>{t.fullName}</option>
            ))}
          </select>
          <input
            required
            type="number"
            placeholder="Agreed Rent (₦)"
            value={tenancyForm.agreedRent}
            onChange={(e) => setTenancyForm({ ...tenancyForm, agreedRent: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
          />
          <input
            required
            type="date"
            value={tenancyForm.startDate}
            onChange={(e) => setTenancyForm({ ...tenancyForm, startDate: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            type="date"
            value={tenancyForm.endDate}
            onChange={(e) => setTenancyForm({ ...tenancyForm, endDate: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={tenancyForm.rentalPeriod}
            onChange={(e) => setTenancyForm({ ...tenancyForm, rentalPeriod: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Annual">Annual</option>
            <option value="Monthly">Monthly</option>
          </select>
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Activate Tenancy
            </button>
          </div>
        </form>
      )}

      {/* Tenancies Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Reference</th>
              <th className="py-3 px-4">Property</th>
              <th className="py-3 px-4">Tenant</th>
              <th className="py-3 px-4">Term</th>
              <th className="py-3 px-4 text-right">Agreed Rent</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {data.tenancies.map((ten) => (
              <tr key={ten.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">{ten.reference}</td>
                <td className="py-3 px-4 font-medium text-slate-900">{ten.propertyName}</td>
                <td className="py-3 px-4 text-slate-700">{ten.tenantName}</td>
                <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">
                  {ten.startDate} to {ten.endDate}
                </td>
                <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                  {formatNaira(ten.agreedRent)}
                  <div className="text-[11px] font-normal text-slate-500">
                    SC: {formatNaira(ten.serviceCharge)}
                  </div>
                </td>
                <td className="py-3 px-4">
                  {canEdit ? (
                    <select
                      value={ten.status}
                      onChange={(e) => handleTenancyStatus(ten.id, e.target.value)}
                      className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white"
                    >
                      {TENANCY_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  ) : (
                    <span
                      className={`text-xs font-semibold ${
                        ten.status === 'Expiring Soon'
                          ? 'text-[#D97706]'
                          : ten.status === 'Expired'
                          ? 'text-[#DC2626]'
                          : 'text-[#16A34A]'
                      }`}
                    >
                      {ten.status}
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {data.tenancies.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                  No tenancies assigned yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Tenant Directory */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.tenants.map((t) => (
          <div key={t.id} className="bg-white border border-slate-200 rounded-xl p-4 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-slate-400">{t.reference}</span>
              <span className="text-slate-500">{t.employerOrBusiness || 'Individual'}</span>
            </div>
            <div className="font-display text-sm font-semibold text-slate-900">{t.fullName}</div>
            <div className="text-slate-600">{t.email} · {t.phone}</div>
            <div className="text-slate-500">
              Emergency: {t.emergencyContactName} ({t.emergencyContactPhone})
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// ENQUIRIES, VIEWINGS & INSPECTIONS TAB
// ============================================================================
export function EnquiriesViewingsInspectionsTab({ data, refresh, notify }: TabProps) {
  const { user, apiFetch } = useAuth();
  const isStaff = user?.role === 'Administrator' || user?.role === 'Property Manager';
  const [showInspectionForm, setShowInspectionForm] = useState(false);

  const [inspectionForm, setInspectionForm] = useState({
    propertyId: '',
    inspectionDate: new Date().toISOString().slice(0, 10),
    findings: '',
    recommendedActions: '',
    conditionRating: 'Fair',
    generateMaintenance: true,
    maintenanceCategory: 'Plumbing',
    maintenancePriority: 'High',
  });

  const handleEnquiryStatus = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/enquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      notify(`Enquiry updated to ${status}.`);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const handleScheduleViewingFromEnquiry = async (enq: any) => {
    if (!enq.propertyId) {
      notify('Link a property first or schedule from listings.', true);
      return;
    }
    try {
      await apiFetch('/api/viewings', {
        method: 'POST',
        body: JSON.stringify({
          enquiryId: enq.id,
          propertyId: enq.propertyId,
          applicantName: enq.fullName,
          applicantEmail: enq.email,
          applicantPhone: enq.phone,
          preferredDate: enq.preferredViewingDate || new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
          preferredTime: '11:00 AM',
        }),
      });
      notify(`Confirmed viewing scheduled for ${enq.fullName}.`);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to schedule viewing', true);
    }
  };

  const handleViewingStatus = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/viewings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      notify(`Viewing marked ${status}.`);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const handleCreateInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/inspections', {
        method: 'POST',
        body: JSON.stringify({
          ...inspectionForm,
          propertyId: Number(inspectionForm.propertyId),
        }),
      });
      notify(
        inspectionForm.generateMaintenance
          ? 'Inspection recorded and maintenance request automatically generated.'
          : 'Inspection recorded.'
      );
      setShowInspectionForm(false);
      setInspectionForm({
        propertyId: '',
        inspectionDate: new Date().toISOString().slice(0, 10),
        findings: '',
        recommendedActions: '',
        conditionRating: 'Fair',
        generateMaintenance: true,
        maintenanceCategory: 'Plumbing',
        maintenancePriority: 'High',
      });
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record inspection', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Enquiries, Viewings &amp; Inspections
          </h2>
          <p className="text-xs text-slate-500">
            Convert public enquiries into confirmed viewings and turn inspection findings into maintenance tasks.
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={() => setShowInspectionForm((v) => !v)}
            className="px-3.5 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-lg cursor-pointer"
          >
            {showInspectionForm ? 'Close' : 'Record Inspection'}
          </button>
        )}
      </div>

      {showInspectionForm && isStaff && (
        <form
          onSubmit={handleCreateInspection}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <select
            required
            value={inspectionForm.propertyId}
            onChange={(e) => setInspectionForm({ ...inspectionForm, propertyId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Select Property...</option>
            {data.properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <input
            required
            type="date"
            value={inspectionForm.inspectionDate}
            onChange={(e) => setInspectionForm({ ...inspectionForm, inspectionDate: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={inspectionForm.conditionRating}
            onChange={(e) => setInspectionForm({ ...inspectionForm, conditionRating: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Excellent">Excellent</option>
            <option value="Good">Good</option>
            <option value="Fair">Fair</option>
            <option value="Needs Attention">Needs Attention</option>
          </select>
          <textarea
            required
            rows={2}
            placeholder="Inspection findings..."
            value={inspectionForm.findings}
            onChange={(e) => setInspectionForm({ ...inspectionForm, findings: e.target.value })}
            className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            placeholder="Recommended actions"
            value={inspectionForm.recommendedActions}
            onChange={(e) => setInspectionForm({ ...inspectionForm, recommendedActions: e.target.value })}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inspectionForm.generateMaintenance}
              onChange={(e) => setInspectionForm({ ...inspectionForm, generateMaintenance: e.target.checked })}
            />
            Auto-generate maintenance request
          </label>
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Save Inspection
            </button>
          </div>
        </form>
      )}

      {/* Enquiries (Staff) */}
      {isStaff && (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900">Inbound Enquiries</h3>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Applicant</th>
                  <th className="py-3 px-4">Source / Interest</th>
                  <th className="py-3 px-4 text-right">Budget</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.enquiries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">{e.reference}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{e.fullName}</div>
                      <div className="text-xs text-slate-500">{e.phone} · {e.email}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{e.source}</div>
                      <div>{e.propertyOfInterest || e.preferredLocation || 'General'}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs">
                      {e.budget ? formatNaira(e.budget) : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={e.status}
                        onChange={(ev) => handleEnquiryStatus(e.id, ev.target.value)}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                      >
                        {['New', 'Under Review', 'Viewing Scheduled', 'Converted', 'Closed'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {e.propertyId && e.status !== 'Viewing Scheduled' && (
                        <button
                          type="button"
                          onClick={() => handleScheduleViewingFromEnquiry(e)}
                          className="text-xs font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                        >
                          Schedule Viewing
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Viewings */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900">Property Viewings</h3>
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Property</th>
                <th className="py-3 px-4">Applicant</th>
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.viewings.map((v) => (
                <tr key={v.id}>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">{v.reference}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">{v.propertyName}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    <div className="font-medium text-slate-900">{v.applicantName}</div>
                    <div>{v.applicantPhone}</div>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">
                    {v.preferredDate} · {v.preferredTime}
                  </td>
                  <td className="py-3 px-4">
                    {isStaff ? (
                      <select
                        value={v.status}
                        onChange={(ev) => handleViewingStatus(v.id, ev.target.value)}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                      >
                        {VIEWING_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-medium">{v.status}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspections */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900">Inspection Reports</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.inspections.map((ins) => (
            <div key={ins.id} className="bg-white border border-slate-200 rounded-xl p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-slate-500">{ins.reference}</span>
                <span className="font-semibold text-slate-900">{ins.conditionRating}</span>
              </div>
              <div className="font-display text-sm font-semibold text-slate-900">{ins.propertyName}</div>
              <div className="text-slate-600">{ins.findings}</div>
              {ins.recommendedActions && (
                <div className="text-slate-500">Recommended: {ins.recommendedActions}</div>
              )}
              <div className="pt-2 border-t border-slate-100 text-slate-400">
                Inspector: {ins.inspectorName} · {ins.inspectionDate}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MAINTENANCE & CONTRACTORS TAB
// ============================================================================
export function MaintenanceContractorsTab({ data, refresh, notify }: TabProps) {
  const { user, apiFetch } = useAuth();
  const isStaff = user?.role === 'Administrator' || user?.role === 'Property Manager';
  const isContractor = user?.role === 'Contractor';
  const [showMaintForm, setShowMaintForm] = useState(false);
  const [showContractorForm, setShowContractorForm] = useState(false);
  const [assignTargetId, setAssignTargetId] = useState<number | null>(null);
  const [assignForm, setAssignForm] = useState({
    contractorId: '',
    appointmentDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    appointmentTime: '10:00 AM',
  });
  const [contractorCatFilter, setContractorCatFilter] = useState('');
  const [contractorLocFilter, setContractorLocFilter] = useState('');

  const [maintForm, setMaintForm] = useState({
    propertyId: '',
    title: '',
    description: '',
    category: 'Plumbing',
    priority: 'Medium',
    preferredAppointmentDate: '',
    accessInstructions: '',
    requiresApproval: false,
  });

  const [contractorForm, setContractorForm] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '+234 ',
    serviceCategories: ['Plumbing', 'Electrical'],
    serviceLocationsText: 'Lekki, Victoria Island, Ikoyi',
  });

  const [jobUpdates, setJobUpdates] = useState<Record<number, { attendanceStatus: string; workProgress: string; partsRequired: string }>>({});

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          ...maintForm,
          propertyId: Number(maintForm.propertyId),
        }),
      });
      notify('Maintenance request logged.');
      setShowMaintForm(false);
      setMaintForm({
        propertyId: '',
        title: '',
        description: '',
        category: 'Plumbing',
        priority: 'Medium',
        preferredAppointmentDate: '',
        accessInstructions: '',
        requiresApproval: false,
      });
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit request', true);
    }
  };

  const handleMaintStatusChange = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/maintenance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Request updated to ${status}.`);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update blocked', true);
    }
  };

  const handleAssignContractor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTargetId) return;
    try {
      await apiFetch(`/api/maintenance/${assignTargetId}/assign`, {
        method: 'POST',
        body: JSON.stringify({
          contractorId: Number(assignForm.contractorId),
          appointmentDate: assignForm.appointmentDate,
          appointmentTime: assignForm.appointmentTime,
        }),
      });
      notify('Contractor assigned and appointment scheduled.');
      setAssignTargetId(null);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Assignment failed', true);
    }
  };

  const handleAssignmentUpdate = async (assignmentId: number, current: any) => {
    const draft = jobUpdates[assignmentId] || {
      attendanceStatus: current.attendanceStatus,
      workProgress: current.workProgress || '',
      partsRequired: current.partsRequired || '',
    };
    try {
      await apiFetch(`/api/assignments/${assignmentId}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      notify('Contractor job update saved.');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Job update blocked', true);
    }
  };

  const handleCreateContractor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/contractors', {
        method: 'POST',
        body: JSON.stringify({
          name: contractorForm.name,
          companyName: contractorForm.companyName,
          email: contractorForm.email,
          phone: contractorForm.phone,
          serviceCategories: contractorForm.serviceCategories,
          serviceLocations: contractorForm.serviceLocationsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      notify('Contractor registered.');
      setShowContractorForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to register contractor', true);
    }
  };

  const filteredContractors = data.contractors.filter((c) => {
    if (contractorCatFilter && !c.serviceCategories.includes(contractorCatFilter)) return false;
    if (
      contractorLocFilter &&
      !c.serviceLocations.some((l: string) => l.toLowerCase().includes(contractorLocFilter.toLowerCase()))
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Maintenance &amp; Contractor Operations
          </h2>
          <p className="text-xs text-slate-500">
            Track requests from report to contractor dispatch, approval locks, and completion.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowContractorForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white rounded-lg cursor-pointer"
            >
              {showContractorForm ? 'Close' : 'Add Contractor'}
            </button>
          )}
          {!isContractor && (
            <button
              type="button"
              onClick={() => setShowMaintForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-lg cursor-pointer"
            >
              {showMaintForm ? 'Close' : 'Report Maintenance'}
            </button>
          )}
        </div>
      </div>

      {showMaintForm && !isContractor && (
        <form
          onSubmit={handleCreateMaintenance}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <select
            required
            value={maintForm.propertyId}
            onChange={(e) => setMaintForm({ ...maintForm, propertyId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Select Property...</option>
            {data.properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={maintForm.category}
            onChange={(e) => setMaintForm({ ...maintForm, category: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {MAINTENANCE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={maintForm.priority}
            onChange={(e) => setMaintForm({ ...maintForm, priority: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {MAINTENANCE_PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <input
            required
            placeholder="Issue Summary"
            value={maintForm.title}
            onChange={(e) => setMaintForm({ ...maintForm, title: e.target.value })}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="date"
            value={maintForm.preferredAppointmentDate}
            onChange={(e) => setMaintForm({ ...maintForm, preferredAppointmentDate: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <textarea
            required
            rows={2}
            placeholder="Detailed description and access instructions..."
            value={maintForm.description}
            onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })}
            className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Submit Request
            </button>
          </div>
        </form>
      )}

      {showContractorForm && isStaff && (
        <form
          onSubmit={handleCreateContractor}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            required
            placeholder="Contractor Name"
            value={contractorForm.name}
            onChange={(e) => setContractorForm({ ...contractorForm, name: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            placeholder="Company Name"
            value={contractorForm.companyName}
            onChange={(e) => setContractorForm({ ...contractorForm, companyName: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={contractorForm.email}
            onChange={(e) => setContractorForm({ ...contractorForm, email: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Phone (+234...)"
            value={contractorForm.phone}
            onChange={(e) => setContractorForm({ ...contractorForm, phone: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Service Locations (comma-separated)"
            value={contractorForm.serviceLocationsText}
            onChange={(e) => setContractorForm({ ...contractorForm, serviceLocationsText: e.target.value })}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Save Contractor
            </button>
          </div>
        </form>
      )}

      {/* Assign Contractor Modal/Panel */}
      {assignTargetId && isStaff && (
        <form
          onSubmit={handleAssignContractor}
          className="bg-white border border-[#0F4C3A] rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Contractor</label>
            <select
              required
              value={assignForm.contractorId}
              onChange={(e) => setAssignForm({ ...assignForm, contractorId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Choose contractor...</option>
              {data.contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.availability} · {c.serviceCategories.join(', ')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input
              required
              type="date"
              value={assignForm.appointmentDate}
              onChange={(e) => setAssignForm({ ...assignForm, appointmentDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Time Slot</label>
            <input
              required
              value={assignForm.appointmentTime}
              onChange={(e) => setAssignForm({ ...assignForm, appointmentTime: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Confirm Assignment
            </button>
            <button
              type="button"
              onClick={() => setAssignTargetId(null)}
              className="px-3 py-2 border border-slate-300 text-xs rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Maintenance Requests List */}
      <div className="space-y-4">
        {data.maintenance.map((m) => {
          const isUrgent = m.priority === 'Urgent' && m.status !== 'Closed' && m.status !== 'Completed';
          const draft = m.assignment
            ? jobUpdates[m.assignment.id] || {
                attendanceStatus: m.assignment.attendanceStatus,
                workProgress: m.assignment.workProgress || '',
                partsRequired: m.assignment.partsRequired || '',
              }
            : null;

          return (
            <div
              key={m.id}
              className={`bg-white border rounded-xl p-5 space-y-3 ${
                isUrgent ? 'border-red-300 bg-red-50/20' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs flex items-center gap-2 flex-wrap">
                    <span className="font-mono-tabular text-slate-500">{m.reference}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-600">{m.category}</span>
                    <span aria-hidden="true">·</span>
                    {isUrgent ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                        <AlertTriangle className="w-3.5 h-3.5" /> Urgent Priority
                      </span>
                    ) : (
                      <span className="text-slate-700 font-medium">{m.priority} Priority</span>
                    )}
                    {m.requiresApproval && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#D97706] font-medium">Approval Required</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900">{m.title}</h3>
                  <div className="text-xs text-slate-500">
                    {m.propertyName} ({m.propertyLocation}) {m.dueDate ? `· Due ${m.dueDate}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isStaff ? (
                    <>
                      <select
                        value={m.status}
                        onChange={(e) => handleMaintStatusChange(m.id, e.target.value)}
                        className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                      >
                        {MAINTENANCE_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setAssignTargetId(m.id)}
                        className="px-3 py-1.5 text-xs font-semibold border border-[#0F4C3A] text-[#0F4C3A] rounded-lg hover:bg-[#0F4C3A] hover:text-white cursor-pointer"
                      >
                        {m.assignment ? 'Reassign' : 'Assign Contractor'}
                      </button>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-slate-800">{m.status}</span>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-700">{m.description}</p>

              {m.assignment && (
                <div className="pt-3 border-t border-slate-100 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                    <span>
                      Assigned: <strong className="text-slate-900">{m.assignment.contractorName}</strong> (
                      {m.assignment.contractorCompany})
                    </span>
                    <span className="font-mono-tabular">
                      Appointment: {m.assignment.appointmentDate} {m.assignment.appointmentTime} · Attendance:{' '}
                      <strong>{m.assignment.attendanceStatus}</strong>
                    </span>
                  </div>

                  {(isContractor || isStaff) && draft && (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-2">
                      <select
                        value={draft.attendanceStatus}
                        onChange={(e) =>
                          setJobUpdates({
                            ...jobUpdates,
                            [m.assignment.id]: { ...draft, attendanceStatus: e.target.value },
                          })
                        }
                        className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                      >
                        {['Scheduled', 'Confirmed', 'On Site', 'Completed', 'Missed'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <input
                        placeholder="Work progress notes..."
                        value={draft.workProgress}
                        onChange={(e) =>
                          setJobUpdates({
                            ...jobUpdates,
                            [m.assignment.id]: { ...draft, workProgress: e.target.value },
                          })
                        }
                        className="px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                      <input
                        placeholder="Parts required..."
                        value={draft.partsRequired}
                        onChange={(e) =>
                          setJobUpdates({
                            ...jobUpdates,
                            [m.assignment.id]: { ...draft, partsRequired: e.target.value },
                          })
                        }
                        className="px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => handleAssignmentUpdate(m.assignment.id, m.assignment)}
                        className="px-3 py-1.5 bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        Save Work Update
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Contractor Finder Directory */}
      {isStaff && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-sm font-bold text-slate-900">Vetted Nigerian Contractors</h3>
            <div className="flex items-center gap-2">
              <select
                value={contractorCatFilter}
                onChange={(e) => setContractorCatFilter(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                <option value="">All Trades</option>
                {MAINTENANCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                placeholder="Filter location (e.g. Lekki)"
                value={contractorLocFilter}
                onChange={(e) => setContractorLocFilter(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredContractors.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-slate-400">{c.reference}</span>
                  <span className="font-semibold text-[#0F4C3A]">{c.availability}</span>
                </div>
                <div className="font-display text-sm font-semibold text-slate-900">{c.name}</div>
                <div className="text-slate-600">{c.companyName}</div>
                <div className="text-slate-500">{c.phone} · {c.workingHours}</div>
                <div className="text-slate-700">Trades: {c.serviceCategories.join(', ')}</div>
                <div className="text-slate-500">Areas: {c.serviceLocations.join(', ')}</div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-mono-tabular">
                  <span>{c.completedJobsCount} completed</span>
                  <span>{c.missedAppointmentsCount} missed</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
