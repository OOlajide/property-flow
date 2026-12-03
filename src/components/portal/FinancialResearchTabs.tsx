import React, { useState } from 'react';
import { Download, Globe, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  formatNaira,
  MAINTENANCE_CATEGORIES,
  SUPPORT_CATEGORIES,
  SUPPORT_STATUSES,
  USER_ROLES,
} from '../../lib/nigerianData';
import type { PortalDataBundle } from './OperationsTabs';

interface TabProps {
  data: PortalDataBundle;
  refresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

// ============================================================================
// APPROVALS & EXPENSES TAB
// ============================================================================
export function ApprovalsExpensesTab({ data, refresh, notify }: TabProps) {
  const { user, apiFetch } = useAuth();
  const isStaff = user?.role === 'Administrator' || user?.role === 'Property Manager';
  const canDecide = isStaff || user?.role === 'Landlord';
  const canQuote = isStaff || user?.role === 'Contractor';

  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [decisionComments, setDecisionComments] = useState<Record<number, string>>({});

  const [quoteForm, setQuoteForm] = useState({
    maintenanceRequestId: '',
    contractorId: '',
    jobDescription: '',
    quotedAmount: 250000,
  });

  const [expenseForm, setExpenseForm] = useState({
    propertyId: '',
    maintenanceRequestId: '',
    quotationId: '',
    contractorId: '',
    category: 'Plumbing',
    description: '',
    approvedAmount: 0,
    actualAmount: 0,
    expenseDate: new Date().toISOString().slice(0, 10),
  });

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/quotations', {
        method: 'POST',
        body: JSON.stringify({
          maintenanceRequestId: Number(quoteForm.maintenanceRequestId),
          contractorId: quoteForm.contractorId ? Number(quoteForm.contractorId) : undefined,
          jobDescription: quoteForm.jobDescription,
          quotedAmount: Number(quoteForm.quotedAmount),
        }),
      });
      notify('Quotation submitted and awaiting approval.');
      setShowQuoteForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit quotation', true);
    }
  };

  const handleDecision = async (quoteId: number, decision: 'Approved' | 'Rejected' | 'More Information Required') => {
    try {
      await apiFetch(`/api/quotations/${quoteId}/decide`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          comments: decisionComments[quoteId] || '',
        }),
      });
      notify(`Quotation marked ${decision}.`);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record decision', true);
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: Number(expenseForm.propertyId),
          maintenanceRequestId: expenseForm.maintenanceRequestId ? Number(expenseForm.maintenanceRequestId) : null,
          quotationId: expenseForm.quotationId ? Number(expenseForm.quotationId) : null,
          contractorId: expenseForm.contractorId ? Number(expenseForm.contractorId) : null,
          category: expenseForm.category,
          description: expenseForm.description,
          approvedAmount: Number(expenseForm.approvedAmount),
          actualAmount: Number(expenseForm.actualAmount),
          expenseDate: expenseForm.expenseDate,
        }),
      });
      notify('Maintenance expense recorded to property ledger.');
      setShowExpenseForm(false);
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record expense', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Approvals &amp; Expenses</h2>
          <p className="text-xs text-slate-500">
            Contractor quotations, landlord/manager approvals, and actual NGN expenditure ledger.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canQuote && (
            <button
              type="button"
              onClick={() => setShowQuoteForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white rounded-lg cursor-pointer"
            >
              {showQuoteForm ? 'Close' : 'Submit Quotation'}
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowExpenseForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-lg cursor-pointer"
            >
              {showExpenseForm ? 'Close' : 'Record Expense'}
            </button>
          )}
        </div>
      </div>

      {showQuoteForm && canQuote && (
        <form
          onSubmit={handleSubmitQuote}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <select
            required
            value={quoteForm.maintenanceRequestId}
            onChange={(e) => setQuoteForm({ ...quoteForm, maintenanceRequestId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Select Maintenance Request...</option>
            {data.maintenance.map((m) => (
              <option key={m.id} value={m.id}>{m.reference} — {m.title}</option>
            ))}
          </select>
          {isStaff && (
            <select
              required
              value={quoteForm.contractorId}
              onChange={(e) => setQuoteForm({ ...quoteForm, contractorId: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Select Contractor...</option>
              {data.contractors.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
          <input
            required
            type="number"
            placeholder="Quoted Amount (₦ NGN)"
            value={quoteForm.quotedAmount}
            onChange={(e) => setQuoteForm({ ...quoteForm, quotedAmount: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
          />
          <textarea
            required
            rows={2}
            placeholder="Scope of works & parts breakdown..."
            value={quoteForm.jobDescription}
            onChange={(e) => setQuoteForm({ ...quoteForm, jobDescription: e.target.value })}
            className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Submit Quotation
            </button>
          </div>
        </form>
      )}

      {showExpenseForm && isStaff && (
        <form
          onSubmit={handleRecordExpense}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <select
            required
            value={expenseForm.propertyId}
            onChange={(e) => setExpenseForm({ ...expenseForm, propertyId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Select Property...</option>
            {data.properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={expenseForm.quotationId}
            onChange={(e) => {
              const q = data.quotations.find((item) => item.id === Number(e.target.value));
              setExpenseForm({
                ...expenseForm,
                quotationId: e.target.value,
                propertyId: q?.propertyId ? String(q.propertyId) : expenseForm.propertyId,
                maintenanceRequestId: q?.maintenanceRequestId ? String(q.maintenanceRequestId) : expenseForm.maintenanceRequestId,
                contractorId: q?.contractorId ? String(q.contractorId) : expenseForm.contractorId,
                approvedAmount: q?.quotedAmount || expenseForm.approvedAmount,
                actualAmount: q?.quotedAmount || expenseForm.actualAmount,
                description: q?.jobDescription || expenseForm.description,
              });
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Link Approved Quotation (Optional)</option>
            {data.quotations
              .filter((q) => q.status === 'Approved')
              .map((q) => (
                <option key={q.id} value={q.id}>
                  {q.reference} — {formatNaira(q.quotedAmount)}
                </option>
              ))}
          </select>
          <select
            value={expenseForm.category}
            onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {MAINTENANCE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            required
            type="number"
            placeholder="Approved Amount (₦)"
            value={expenseForm.approvedAmount}
            onChange={(e) => setExpenseForm({ ...expenseForm, approvedAmount: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
          />
          <input
            required
            type="number"
            placeholder="Actual Amount Paid (₦)"
            value={expenseForm.actualAmount}
            onChange={(e) => setExpenseForm({ ...expenseForm, actualAmount: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-tabular"
          />
          <input
            required
            type="date"
            value={expenseForm.expenseDate}
            onChange={(e) => setExpenseForm({ ...expenseForm, expenseDate: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            required
            placeholder="Expense description..."
            value={expenseForm.description}
            onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
            className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Save Expense
            </button>
          </div>
        </form>
      )}

      {/* Quotations & Approvals Queue */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900">Quotations &amp; Approval Queue</h3>
        <div className="space-y-3">
          {data.quotations.map((q) => (
            <div key={q.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">
                    <span className="font-mono-tabular">{q.reference}</span> · {q.maintenanceRef} · {q.propertyName}
                  </div>
                  <div className="mt-1 font-display text-base font-bold text-slate-900">
                    {q.contractorName} {q.contractorCompany ? `(${q.contractorCompany})` : ''}
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{q.jobDescription}</p>
                </div>
                <div className="text-right">
                  <div className="font-mono-tabular text-lg font-bold text-slate-900">
                    {formatNaira(q.quotedAmount)}
                  </div>
                  <div
                    className={`text-xs font-semibold ${
                      q.status === 'Approved'
                        ? 'text-[#16A34A]'
                        : q.status === 'Rejected'
                        ? 'text-[#DC2626]'
                        : 'text-[#D97706]'
                    }`}
                  >
                    {q.status}
                  </div>
                </div>
              </div>

              {canDecide && q.status === 'Pending Approval' && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <input
                    placeholder="Optional approval comment..."
                    value={decisionComments[q.id] || ''}
                    onChange={(e) => setDecisionComments({ ...decisionComments, [q.id]: e.target.value })}
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => handleDecision(q.id, 'Approved')}
                    className="px-3 py-1.5 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(q.id, 'More Information Required')}
                    className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Request Info
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(q.id, 'Rejected')}
                    className="px-3 py-1.5 border border-red-300 text-red-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Recorded Expenses Table */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900">Recorded Maintenance Expenses</h3>
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Property</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Approved</th>
                <th className="py-3 px-4 text-right">Actual Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.expenses.map((e) => (
                <tr key={e.id}>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">{e.reference}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">{e.propertyName}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    <div>{e.description}</div>
                    <div className="text-slate-400">
                      {e.category} {e.contractorName ? `· ${e.contractorName}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">{e.expenseDate}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-600">
                    {formatNaira(e.approvedAmount)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                    {formatNaira(e.actualAmount)}
                  </td>
                </tr>
              ))}
              {data.expenses.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    No maintenance expenses recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SUPPORT & COMMUNICATIONS TAB
// ============================================================================
export function SupportCommunicationsTab({ data, refresh, notify }: TabProps) {
  const { user, apiFetch } = useAuth();
  const isStaff = user?.role === 'Administrator' || user?.role === 'Property Manager';
  const [ticketForm, setTicketForm] = useState({
    propertyId: '',
    category: 'Tenancy Enquiry',
    subject: '',
    description: '',
    priority: 'Medium',
  });
  const [responses, setResponses] = useState<Record<number, { status: string; response: string }>>({});

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/support', {
        method: 'POST',
        body: JSON.stringify({
          ...ticketForm,
          propertyId: ticketForm.propertyId ? Number(ticketForm.propertyId) : null,
        }),
      });
      notify('Support request submitted.');
      setTicketForm({ propertyId: '', category: 'Tenancy Enquiry', subject: '', description: '', priority: 'Medium' });
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit ticket', true);
    }
  };

  const handleStaffReply = async (id: number, currentStatus: string) => {
    const draft = responses[id] || { status: currentStatus, response: '' };
    try {
      await apiFetch(`/api/support/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      notify('Ticket updated and communication logged.');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update ticket', true);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">Support &amp; Communications</h2>
        <p className="text-xs text-slate-500">
          Tenant and landlord enquiries, complaints, staff responses, and audit communication logs.
        </p>
      </div>

      <form
        onSubmit={handleSubmitTicket}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <select
          value={ticketForm.category}
          onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          {SUPPORT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={ticketForm.propertyId}
          onChange={(e) => setTicketForm({ ...ticketForm, propertyId: e.target.value })}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">General / No Specific Property</option>
          {data.properties.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select
          value={ticketForm.priority}
          onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
          <option value="Urgent">Urgent</option>
        </select>
        <input
          required
          placeholder="Subject"
          value={ticketForm.subject}
          onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
          className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <textarea
          required
          rows={2}
          placeholder="Describe your enquiry or complaint..."
          value={ticketForm.description}
          onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
          className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <div className="md:col-span-3 flex justify-end">
          <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
            Submit Support Ticket
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {data.support.map((t) => {
          const draft = responses[t.id] || { status: t.status, response: t.response || '' };
          return (
            <div key={t.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  <span className="font-mono-tabular">{t.reference}</span> · {t.category} · {t.submittedByName}
                </span>
                <span className="font-semibold text-slate-800">{t.status}</span>
              </div>
              <div className="font-display text-sm font-bold text-slate-900">{t.subject}</div>
              <p className="text-sm text-slate-600">{t.description}</p>
              {t.response && (
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
                  <strong>Staff Response:</strong> {t.response}
                </div>
              )}
              {isStaff && (
                <div className="pt-2 flex flex-wrap gap-2">
                  <select
                    value={draft.status}
                    onChange={(e) => setResponses({ ...responses, [t.id]: { ...draft, status: e.target.value } })}
                    className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    {SUPPORT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Enter response..."
                    value={draft.response}
                    onChange={(e) => setResponses({ ...responses, [t.id]: { ...draft, response: e.target.value } })}
                    className="flex-1 min-w-[220px] text-xs border border-slate-300 rounded-lg px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => handleStaffReply(t.id, t.status)}
                    className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Save Reply
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {data.communications.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-display text-sm font-bold text-slate-900">Communication History</h3>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {data.communications.map((c) => (
              <div key={c.id} className="p-4 text-xs flex items-start justify-between gap-4">
                <div>
                  <div className="font-semibold text-slate-900">{c.subject}</div>
                  <div className="text-slate-600 mt-0.5">{c.message}</div>
                </div>
                <div className="text-slate-400 whitespace-nowrap shrink-0">
                  {c.senderName} · {c.channel}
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
// MARKET RESEARCH TAB
// ============================================================================
export function MarketResearchTab({ notify }: { notify: (m: string, err?: boolean) => void }) {
  const { apiFetch } = useAuth();
  const [research, setResearch] = useState<{ listings: any[]; analytics: any } | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [urlCity, setUrlCity] = useState('Lagos');
  const [urlLocation, setUrlLocation] = useState('Lekki Phase 1');
  const [csvText, setCsvText] = useState(
    'title,location,city,state,propertyType,bedrooms,price,period,features,source_url\n3 Bed Luxury Flat Ikoyi,Ikoyi,Lagos,Lagos,Apartment / Flat,3,22000000,Annual,Pool|24h Power|Elevator,https://public-example.ng/ikoyi-flat'
  );

  const loadResearch = async () => {
    try {
      const res = await apiFetch<{ listings: any[]; analytics: any }>('/api/market-research');
      setResearch(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load market research', true);
    }
  };

  React.useEffect(() => {
    loadResearch();
  }, []);

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ inserted: number; duplicatesSkipped: number }>(
        '/api/market-research/import-csv',
        { method: 'POST', body: JSON.stringify({ csvText }) }
      );
      notify(`Imported ${res.inserted} listings (${res.duplicatesSkipped} duplicates skipped).`);
      await loadResearch();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV import failed', true);
    }
  };

  const handleCollectUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/market-research/collect', {
        method: 'POST',
        body: JSON.stringify({ url: urlInput, city: urlCity, state: urlCity === 'Abuja' ? 'FCT Abuja' : 'Lagos', location: urlLocation }),
      });
      notify('Public listing collected for staff review.');
      setUrlInput('');
      await loadResearch();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Collection blocked or failed', true);
    }
  };

  const handleReviewStatus = async (id: number, reviewStatus: string) => {
    try {
      await apiFetch(`/api/market-research/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ reviewStatus }),
      });
      notify(`Listing marked ${reviewStatus}.`);
      await loadResearch();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">Property Market Research</h2>
        <p className="text-xs text-slate-500">
          Public comparable rental listings kept strictly separate from verified PropertyFlow inventory. Respects robots.txt and supports CSV import.
        </p>
      </div>

      {research?.analytics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {research.analytics.cityBreakdown.map((c: any) => (
            <div key={c.city} className="bg-white border border-slate-200 rounded-xl p-4 text-xs space-y-1">
              <div className="font-display text-sm font-bold text-slate-900">{c.city} Benchmark</div>
              <div className="text-slate-600">
                Avg Rent: <strong className="font-mono-tabular text-slate-900">{formatNaira(c.averagePrice)}</strong>
              </div>
              <div className="text-slate-500 font-mono-tabular">
                Range: {formatNaira(c.minPrice)} – {formatNaira(c.maxPrice)} ({c.count} listings)
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCollectUrl} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
            <Globe className="w-4 h-4 text-[#0F4C3A]" />
            Collect Public Listing URL (Robots-Compliant)
          </div>
          <input
            required
            type="url"
            placeholder="https://example-public-listing.ng/..."
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={urlCity}
              onChange={(e) => setUrlCity(e.target.value)}
              placeholder="City"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              value={urlLocation}
              onChange={(e) => setUrlLocation(e.target.value)}
              placeholder="Neighbourhood"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button type="submit" className="px-4 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg cursor-pointer">
            Fetch Public Metadata
          </button>
        </form>

        <form onSubmit={handleImportCsv} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
            <Plus className="w-4 h-4 text-[#0F4C3A]" />
            CSV Market Import (Auto Duplicate Detection)
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono-tabular border border-slate-300 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
            Import CSV Rows
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Reference</th>
              <th className="py-3 px-4">Title</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4 text-right">Advertised Rent</th>
              <th className="py-3 px-4">Collected</th>
              <th className="py-3 px-4">Review Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {(research?.listings || []).map((r) => (
              <tr key={r.id}>
                <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500">{r.reference}</td>
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900">{r.title}</div>
                  <div className="text-xs text-slate-500">{r.propertyType} · {r.sourceDomain}</div>
                </td>
                <td className="py-3 px-4 text-xs text-slate-600">{r.location}, {r.city}</td>
                <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                  {formatNaira(r.advertisedPrice)}
                </td>
                <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500">{r.collectedDate}</td>
                <td className="py-3 px-4">
                  <select
                    value={r.reviewStatus}
                    onChange={(e) => handleReviewStatus(r.id, e.target.value)}
                    className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                  >
                    <option value="Pending Review">Pending Review</option>
                    <option value="Reviewed">Reviewed</option>
                    <option value="Archived">Archived</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// REPORTS & USERS TAB
// ============================================================================
export function ReportsUsersTab({ notify }: { notify: (m: string, err?: boolean) => void }) {
  const { user, apiFetch } = useAuth();
  const isAdmin = user?.role === 'Administrator';
  const [usersList, setUsersList] = useState<any[]>([]);

  React.useEffect(() => {
    if (isAdmin) {
      apiFetch<any[]>('/api/users').then(setUsersList).catch(() => {});
    }
  }, [isAdmin]);

  const downloadReport = async (type: string) => {
    try {
      const csv = await apiFetch<string>(`/api/reports/export?type=${type}`);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `propertyflow-${type}-report.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      notify(`Exported ${type} CSV report.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', true);
    }
  };

  const handleRoleUpdate = async (userId: number, role: string) => {
    try {
      await apiFetch(`/api/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      notify('User role updated.');
      const refreshed = await apiFetch<any[]>('/api/users');
      setUsersList(refreshed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Role update failed', true);
    }
  };

  const reports = [
    { id: 'properties', title: 'Property Portfolio Report', desc: 'All managed properties, locations, NGN rental rates, and statuses.' },
    { id: 'occupancy', title: 'Occupancy & Availability Report', desc: 'Availability breakdown across residential and commercial assets.' },
    { id: 'tenancy_expiry', title: 'Tenancy Expiry Schedule', desc: 'Active, expiring soon, and expired lease agreements.' },
    { id: 'maintenance', title: 'Maintenance Operations Log', desc: 'Requests, priorities, due dates, and completion statuses.' },
    { id: 'contractors', title: 'Contractor Performance Report', desc: 'Completed jobs, missed appointments, and ratings.' },
    { id: 'expenses', title: 'NGN Maintenance Expenses Ledger', desc: 'Approved vs actual maintenance expenditures by property and vendor.' },
    { id: 'enquiries', title: 'Inbound Enquiries Report', desc: 'All property, landlord, and contact enquiries with conversion statuses.' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">Exportable Reports &amp; Access Control</h2>
        <p className="text-xs text-slate-500">
          Download live CSV reports directly from PostgreSQL records.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((rep) => (
          <div key={rep.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">{rep.title}</h3>
              <p className="text-xs text-slate-600 mt-1">{rep.desc}</p>
            </div>
            <button
              type="button"
              onClick={() => downloadReport(rep.id)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        ))}
      </div>

      {isAdmin && (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900">User Accounts &amp; Role Assignment</h3>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Account Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-medium text-slate-900">{u.fullName}</td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-600">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleUpdate(u.id, e.target.value)}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                      >
                        {USER_ROLES.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {u.isDemo ? 'Demonstration Record' : 'Standard User'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
