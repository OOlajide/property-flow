import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  ClipboardCheck,
  FileBarChart,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Receipt,
  RefreshCw,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatNaira, type UserRole } from '../lib/nigerianData';
import {
  EnquiriesViewingsInspectionsTab,
  MaintenanceContractorsTab,
  PropertiesLandlordsTab,
  TenantsTenanciesTab,
  type PortalDataBundle,
} from './portal/OperationsTabs';
import {
  ApprovalsExpensesTab,
  MarketResearchTab,
  ReportsUsersTab,
  SupportCommunicationsTab,
} from './portal/FinancialResearchTabs';

type WorkspaceTab =
  | 'dashboard'
  | 'properties'
  | 'tenancies'
  | 'viewings'
  | 'maintenance'
  | 'approvals'
  | 'support'
  | 'research'
  | 'reports';

interface NavItem {
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['Administrator', 'Property Manager', 'Landlord', 'Tenant', 'Contractor'],
  },
  {
    id: 'properties',
    label: 'Properties & Landlords',
    icon: Building2,
    roles: ['Administrator', 'Property Manager', 'Landlord', 'Tenant'],
  },
  {
    id: 'tenancies',
    label: 'Tenants & Tenancies',
    icon: Users,
    roles: ['Administrator', 'Property Manager', 'Landlord', 'Tenant'],
  },
  {
    id: 'viewings',
    label: 'Enquiries & Inspections',
    icon: ClipboardCheck,
    roles: ['Administrator', 'Property Manager', 'Landlord'],
  },
  {
    id: 'maintenance',
    label: 'Maintenance & Contractors',
    icon: Wrench,
    roles: ['Administrator', 'Property Manager', 'Landlord', 'Tenant', 'Contractor'],
  },
  {
    id: 'approvals',
    label: 'Approvals & Expenses',
    icon: Receipt,
    roles: ['Administrator', 'Property Manager', 'Landlord', 'Contractor'],
  },
  {
    id: 'support',
    label: 'Support & Comms',
    icon: MessageSquare,
    roles: ['Administrator', 'Property Manager', 'Landlord', 'Tenant', 'Contractor'],
  },
  {
    id: 'research',
    label: 'Market Research',
    icon: Globe,
    roles: ['Administrator', 'Property Manager'],
  },
  {
    id: 'reports',
    label: 'Reports & Users',
    icon: FileBarChart,
    roles: ['Administrator', 'Property Manager', 'Landlord'],
  },
];

export function PortalWorkspace({ onBackToPublic }: { onBackToPublic: () => void }) {
  const { user, logout, apiFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError?: boolean } | null>(null);

  const [bundle, setBundle] = useState<PortalDataBundle>({
    properties: [],
    landlords: [],
    tenants: [],
    tenancies: [],
    enquiries: [],
    viewings: [],
    inspections: [],
    maintenance: [],
    contractors: [],
    quotations: [],
    expenses: [],
    support: [],
    communications: [],
  });

  const notify = useCallback((msg: string, isError = false) => {
    setFeedback({ msg, isError });
    setTimeout(() => setFeedback(null), 5000);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const safeFetch = async (url: string) => {
      try {
        return await apiFetch<any[]>(url);
      } catch {
        return [];
      }
    };

    try {
      const [
        dashData,
        notifs,
        props,
        lnds,
        tnts,
        tens,
        enqs,
        viws,
        inss,
        maint,
        ctrs,
        quotes,
        exps,
        sup,
        comms,
      ] = await Promise.all([
        apiFetch<any>('/api/dashboard').catch(() => null),
        safeFetch('/api/notifications'),
        safeFetch('/api/properties'),
        ['Administrator', 'Property Manager', 'Landlord'].includes(user.role)
          ? safeFetch('/api/landlords')
          : Promise.resolve([]),
        ['Administrator', 'Property Manager', 'Landlord', 'Tenant'].includes(user.role)
          ? safeFetch('/api/tenants')
          : Promise.resolve([]),
        safeFetch('/api/tenancies'),
        ['Administrator', 'Property Manager'].includes(user.role)
          ? safeFetch('/api/enquiries')
          : Promise.resolve([]),
        ['Administrator', 'Property Manager', 'Landlord'].includes(user.role)
          ? safeFetch('/api/viewings')
          : Promise.resolve([]),
        ['Administrator', 'Property Manager', 'Landlord'].includes(user.role)
          ? safeFetch('/api/inspections')
          : Promise.resolve([]),
        safeFetch('/api/maintenance'),
        safeFetch('/api/contractors'),
        safeFetch('/api/quotations'),
        ['Administrator', 'Property Manager', 'Landlord'].includes(user.role)
          ? safeFetch('/api/expenses')
          : Promise.resolve([]),
        safeFetch('/api/support'),
        safeFetch('/api/communications'),
      ]);

      setDashboard(dashData);
      setNotifications(notifs);
      setBundle({
        properties: props,
        landlords: lnds,
        tenants: tnts,
        tenancies: tens,
        enquiries: enqs,
        viewings: viws,
        inspections: inss,
        maintenance: maint,
        contractors: ctrs,
        quotations: quotes,
        expenses: exps,
        support: sup,
        communications: comms,
      });
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleMarkNotificationRead = async (id: number) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const handleRunAutomation = async () => {
    try {
      const res = await apiFetch<any>('/api/automation/run', { method: 'POST' });
      notify(
        `Automation checks complete: ${res.expiringUpdated} expiring, ${res.expiredUpdated} expired, ${res.overdueAlertsCreated} overdue alerts.`
      );
      await loadWorkspaceData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Automation check failed', true);
    }
  };

  if (!user) return null;

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeNavLabel = visibleNav.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F9FA] text-[#111827]">
      {/* Left Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToPublic}
            className="font-display text-lg font-bold tracking-tight text-slate-900 cursor-pointer"
          >
            PropertyFlow
          </button>
          <span className="text-[11px] font-medium text-[#0F4C3A]">{user.role}</span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F4C3A] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-slate-200 space-y-2 text-xs">
          <div className="font-semibold text-slate-900 truncate">{user.fullName}</div>
          <div className="text-slate-500 truncate font-mono-tabular">{user.email}</div>
          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToPublic}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Public Site
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 relative">
          <div className="text-xs text-slate-500 flex items-center gap-2 truncate">
            <span>Workspace</span>
            <span>/</span>
            <span className="font-semibold text-slate-900">{activeNavLabel}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {(user.role === 'Administrator' || user.role === 'Property Manager') && (
              <button
                type="button"
                onClick={handleRunAutomation}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Run Expiry &amp; SLA Checks
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowNotifications((v) => !v)}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Alerts</span>
              {unreadCount > 0 && (
                <span className="font-mono-tabular font-bold text-[#DC2626]">{unreadCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              className="lg:hidden px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg cursor-pointer"
            >
              Sign Out
            </button>
          </div>

          {/* Notification Centre Popover */}
          {showNotifications && (
            <div className="absolute right-6 top-14 z-40 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="font-display text-xs font-bold text-slate-900">
                  Notification Centre
                </span>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-semibold text-[#0F4C3A] hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500">No notifications yet.</div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleMarkNotificationRead(n.id)}
                      className={`w-full text-left p-3.5 text-xs hover:bg-slate-50 transition-colors cursor-pointer ${
                        n.isRead ? 'opacity-65' : 'bg-emerald-50/30'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">{n.title}</div>
                      <div className="text-slate-600 mt-0.5">{n.message}</div>
                      <div className="text-[11px] text-slate-400 mt-1 font-mono-tabular">
                        {new Date(n.createdAt).toLocaleString('en-NG')} · {n.isRead ? 'Read' : 'Unread'}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </header>

        {/* Action Feedback Banner */}
        {feedback && (
          <div
            className={`mx-6 mt-4 px-4 py-2.5 rounded-lg text-xs font-medium border ${
              feedback.isError
                ? 'bg-red-50 text-red-800 border-red-200'
                : 'bg-emerald-50 text-emerald-900 border-emerald-200'
            }`}
          >
            {feedback.msg}
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {loading && !dashboard ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && dashboard && (
                <div className="space-y-8">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-slate-900">
                      {user.role} Operations Overview
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                      Live figures computed directly from PostgreSQL records.
                    </p>
                  </div>

                  {/* Primary KPI Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Portfolio Properties</div>
                      <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                        {dashboard.propertyStats.total}
                      </div>
                      <div className="mt-1 text-xs text-slate-600 tabular-nums">
                        {dashboard.propertyStats.available} available · {dashboard.propertyStats.occupied} occupied
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Active &amp; Expiring Tenancies</div>
                      <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                        {dashboard.tenantStats.activeTenancies + dashboard.tenantStats.expiringTenancies}
                      </div>
                      <div className="mt-1 text-xs text-[#D97706] tabular-nums font-medium">
                        {dashboard.tenantStats.expiringTenancies} expiring soon · {dashboard.tenantStats.expiredTenancies} expired
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Open Maintenance</div>
                      <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                        {dashboard.maintenanceStats.total - dashboard.maintenanceStats.completed}
                      </div>
                      <div className="mt-1 text-xs text-[#DC2626] tabular-nums font-medium">
                        {dashboard.maintenanceStats.urgentRequests} urgent · {dashboard.maintenanceStats.overdue} overdue
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">Maintenance Expenditure</div>
                      <div className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
                        {formatNaira(dashboard.financialStats.totalMaintenanceExpenses)}
                      </div>
                      <div className="mt-1 text-xs text-slate-600 font-mono-tabular">
                        {dashboard.financialStats.pendingQuotationsCount} pending quotes (
                        {formatNaira(dashboard.financialStats.pendingQuotationsValue)})
                      </div>
                    </div>
                  </div>

                  {/* Secondary Operational Breakdowns */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                      <h2 className="font-display text-sm font-bold text-slate-900">
                        Maintenance Pipeline
                      </h2>
                      <div className="space-y-2 text-xs">
                        {[
                          ['New Requests', dashboard.maintenanceStats.newRequests],
                          ['Awaiting Contractor', dashboard.maintenanceStats.awaitingContractor],
                          ['Awaiting Approval', dashboard.maintenanceStats.awaitingApproval],
                          ['Work in Progress', dashboard.maintenanceStats.inProgress],
                          ['Completed / Closed', dashboard.maintenanceStats.completed],
                        ].map(([label, val]) => (
                          <div key={String(label)} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                            <span className="text-slate-600">{label}</span>
                            <span className="font-mono-tabular font-semibold text-slate-900">{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                      <h2 className="font-display text-sm font-bold text-slate-900">
                        Properties by Location
                      </h2>
                      <div className="space-y-2 text-xs">
                        {dashboard.propertyStats.byLocation.map((item: any) => (
                          <div key={item.label} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                            <span className="text-slate-600">{item.label}</span>
                            <span className="font-mono-tabular font-semibold text-slate-900">{item.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                      <h2 className="font-display text-sm font-bold text-slate-900">
                        Expenses by Property &amp; Contractor
                      </h2>
                      <div className="space-y-2 text-xs">
                        {dashboard.financialStats.byProperty.length === 0 ? (
                          <p className="text-slate-500">No maintenance expenses recorded for your scope.</p>
                        ) : (
                          dashboard.financialStats.byProperty.map((item: any) => (
                            <div key={item.label} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                              <span className="text-slate-600 truncate pr-3">{item.label}</span>
                              <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                                {formatNaira(item.amount)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'properties' && (
                <PropertiesLandlordsTab data={bundle} refresh={loadWorkspaceData} notify={notify} />
              )}
              {activeTab === 'tenancies' && (
                <TenantsTenanciesTab data={bundle} refresh={loadWorkspaceData} notify={notify} />
              )}
              {activeTab === 'viewings' && (
                <EnquiriesViewingsInspectionsTab data={bundle} refresh={loadWorkspaceData} notify={notify} />
              )}
              {activeTab === 'maintenance' && (
                <MaintenanceContractorsTab data={bundle} refresh={loadWorkspaceData} notify={notify} />
              )}
              {activeTab === 'approvals' && (
                <ApprovalsExpensesTab data={bundle} refresh={loadWorkspaceData} notify={notify} />
              )}
              {activeTab === 'support' && (
                <SupportCommunicationsTab data={bundle} refresh={loadWorkspaceData} notify={notify} />
              )}
              {activeTab === 'research' && <MarketResearchTab notify={notify} />}
              {activeTab === 'reports' && <ReportsUsersTab notify={notify} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
