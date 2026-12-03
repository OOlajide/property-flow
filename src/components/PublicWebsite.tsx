import React, { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Mail, MapPin, Phone, Search, ShieldCheck, Wrench } from 'lucide-react';
import { PropertyImage } from './PropertyImage';
import {
  formatNaira,
  MAJOR_NIGERIAN_CITIES,
  NIGERIAN_STATES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
} from '../lib/nigerianData';

export interface PublicProperty {
  id: number;
  reference: string;
  name: string;
  description: string;
  address: string;
  neighbourhood: string;
  city: string;
  state: string;
  category: string;
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  features: string[];
  photos: string[];
  rentalPrice: number;
  rentalPeriod: string;
  agencyFeePercent: number;
  legalFeePercent: number;
  cautionDeposit: number;
  serviceCharge: number;
  status: string;
  isFeatured: boolean;
}

type PublicView = 'home' | 'listings' | 'detail' | 'landlords' | 'contact';

interface PublicWebsiteProps {
  onOpenAuth: () => void;
  isAuthenticated: boolean;
  onOpenWorkspace: () => void;
}

const FAQS = [
  {
    q: 'How does PropertyFlow handle Nigerian rental fees and service charges?',
    a: 'Every property listing and tenancy record clearly itemises annual or monthly base rent in Nigerian Naira (₦), agency fee percentage, legal fee percentage, refundable caution deposit, and estate service charge.',
  },
  {
    q: 'Can landlords review and approve contractor quotations before work begins?',
    a: 'Yes. Whenever a maintenance job requires approval, PropertyFlow enforces a hard workflow lock so contractors cannot proceed with paid work until a manager or property owner records approval.',
  },
  {
    q: 'Which locations across Nigeria does PropertyFlow support?',
    a: 'PropertyFlow includes native support for all 36 states and FCT Abuja, with pre-configured location indexing across Lagos (Lekki, Victoria Island, Ikoyi, Ikeja, Yaba, Surulere, Gbagada, Magodo), Abuja (Maitama, Wuse, Asokoro, Gwarinpa, Jabi), Port Harcourt, Ibadan, and more.',
  },
];

export function PublicWebsite({
  onOpenAuth,
  isAuthenticated,
  onOpenWorkspace,
}: PublicWebsiteProps) {
  const [view, setView] = useState<PublicView>('home');
  const [properties, setProperties] = useState<PublicProperty[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<PublicProperty | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Listing Filters
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [bedroomFilter, setBedroomFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [maxPriceFilter, setMaxPriceFilter] = useState('');

  // Enquiry / Viewing / Contact Form state
  const [enquiryForm, setEnquiryForm] = useState({
    fullName: '',
    email: '',
    phone: '+234 ',
    propertyOfInterest: '',
    preferredLocation: 'Victoria Island, Lagos',
    budget: '15000000',
    preferredViewingDate: '',
    requirements: '',
  });
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [enquirySuccessRef, setEnquirySuccessRef] = useState<string | null>(null);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);

  const [viewingForm, setViewingForm] = useState({
    applicantName: '',
    applicantEmail: '',
    applicantPhone: '+234 ',
    preferredDate: '',
    preferredTime: '11:00 AM',
  });
  const [viewingSuccessRef, setViewingSuccessRef] = useState<string | null>(null);
  const [viewingError, setViewingError] = useState<string | null>(null);
  const [submittingViewing, setSubmittingViewing] = useState(false);

  const fetchListings = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (cityFilter) params.set('city', cityFilter);
      if (typeFilter) params.set('propertyType', typeFilter);
      if (bedroomFilter) params.set('bedrooms', bedroomFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (maxPriceFilter) params.set('maxPrice', maxPriceFilter);

      const resp = await fetch(`/api/public/properties?${params.toString()}`);
      if (!resp.ok) throw new Error('Unable to load property listings.');
      const data = (await resp.json()) as PublicProperty[];
      setProperties(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [cityFilter, typeFilter, bedroomFilter, statusFilter, maxPriceFilter]);

  const openPropertyDetail = (prop: PublicProperty) => {
    setSelectedProperty(prop);
    setEnquiryForm((prev) => ({
      ...prev,
      propertyOfInterest: prop.name,
      preferredLocation: `${prop.neighbourhood}, ${prop.city}`,
      budget: String(prop.rentalPrice),
    }));
    setEnquirySuccessRef(null);
    setViewingSuccessRef(null);
    setView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnquirySubmit = async (
    e: React.FormEvent,
    source: 'Property Enquiry' | 'Landlord Service' | 'Contact Form'
  ) => {
    e.preventDefault();
    setSubmittingEnquiry(true);
    setEnquiryError(null);
    setEnquirySuccessRef(null);
    try {
      const resp = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          fullName: enquiryForm.fullName,
          email: enquiryForm.email,
          phone: enquiryForm.phone,
          propertyId: selectedProperty && source === 'Property Enquiry' ? selectedProperty.id : null,
          propertyOfInterest: enquiryForm.propertyOfInterest || undefined,
          preferredLocation: enquiryForm.preferredLocation || undefined,
          budget: enquiryForm.budget ? Number(enquiryForm.budget) : null,
          preferredViewingDate: enquiryForm.preferredViewingDate || undefined,
          requirements: enquiryForm.requirements || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Submission failed.');
      setEnquirySuccessRef(data.reference);
      setEnquiryForm({
        fullName: '',
        email: '',
        phone: '+234 ',
        propertyOfInterest: '',
        preferredLocation: 'Victoria Island, Lagos',
        budget: '',
        preferredViewingDate: '',
        requirements: '',
      });
    } catch (err) {
      setEnquiryError(err instanceof Error ? err.message : 'Failed to submit enquiry.');
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const handleViewingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;
    setSubmittingViewing(true);
    setViewingError(null);
    setViewingSuccessRef(null);
    try {
      const resp = await fetch('/api/public/viewings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: selectedProperty.id,
          ...viewingForm,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Unable to book viewing.');
      setViewingSuccessRef(data.reference);
      setViewingForm({
        applicantName: '',
        applicantEmail: '',
        applicantPhone: '+234 ',
        preferredDate: '',
        preferredTime: '11:00 AM',
      });
    } catch (err) {
      setViewingError(err instanceof Error ? err.message : 'Unable to book viewing.');
    } finally {
      setSubmittingViewing(false);
    }
  };

  const featuredProperties = properties.filter((p) => p.isFeatured).slice(0, 6);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('home')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            PropertyFlow
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setView('home')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                view === 'home' ? 'text-[#0F4C3A] underline underline-offset-4' : 'hover:text-slate-900'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setView('listings')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                view === 'listings' || view === 'detail'
                  ? 'text-[#0F4C3A] underline underline-offset-4'
                  : 'hover:text-slate-900'
              }`}
            >
              Listings
            </button>
            <button
              type="button"
              onClick={() => setView('landlords')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                view === 'landlords' ? 'text-[#0F4C3A] underline underline-offset-4' : 'hover:text-slate-900'
              }`}
            >
              Landlords
            </button>
            <button
              type="button"
              onClick={() => setView('contact')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                view === 'contact' ? 'text-[#0F4C3A] underline underline-offset-4' : 'hover:text-slate-900'
              }`}
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C3A] hover:bg-[#0B3B2D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Workspace
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C3A] hover:bg-[#0B3B2D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Portal Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Nav Strip */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600">
        {(['home', 'listings', 'landlords', 'contact'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setView(tab)}
            className={`capitalize whitespace-nowrap shrink-0 px-2 py-1 rounded ${
              view === tab ? 'bg-slate-100 text-[#0F4C3A] font-semibold' : ''
            }`}
          >
            {tab === 'landlords' ? 'Landlord Services' : tab}
          </button>
        ))}
      </div>

      {/* =================================================================== */}
      {/* VIEW: HOMEPAGE */}
      {/* =================================================================== */}
      {view === 'home' && (
        <main className="flex-1">
          {/* Hero Split Section */}
          <section className="bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#0F4C3A] tracking-wide mb-3">
                  Lagos · Abuja · Port Harcourt · Nationwide
                </p>
                <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                  Centralised property management and maintenance for Nigerian real estate.
                </h1>
                <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
                  PropertyFlow brings verified listings, landlord portfolios, tenancy administration,
                  inspections, contractor quotations, and NGN financial reporting into one operational platform.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setView('listings')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Browse Verified Listings
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('landlords')}
                    className="inline-flex items-center px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    For Property Owners
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-72 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <PropertyImage
                    src="/src/assets/images/hero_lagos_residence_1796323276347.jpg"
                    alt="Contemporary luxury residential apartments in Victoria Island, Lagos"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Operational Summary Strip */}
            <div className="max-w-7xl mx-auto px-6 pb-10">
              <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-[#F8F9FA] divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="p-5">
                  <div className="text-xs text-slate-500">Managed Jurisdictions</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    36 States + FCT
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-500">Approval Gate Control</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    100% Enforced
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-500">Currency &amp; Fee Ledger</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    NGN (₦) Native
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-500">Operational Portals</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    5 Dedicated Roles
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Featured Nigerian Properties */}
          <section className="max-w-7xl mx-auto px-6 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
                  Featured Properties
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Residential and commercial spaces managed directly through PropertyFlow.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setView('listings')}
                className="text-sm font-semibold text-[#0F4C3A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                View all listings
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
                ))}
              </div>
            ) : loadError ? (
              <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">
                {loadError}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredProperties.map((prop) => (
                  <article
                    key={prop.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                  >
                    <PropertyImage src={prop.photos[0]} alt={prop.name} className="w-full h-52 object-cover" />
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                        <span>{prop.neighbourhood}, {prop.city}</span>
                        <span aria-hidden="true">·</span>
                        <span>{prop.propertyType}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            prop.status === 'Available'
                              ? 'text-[#16A34A] font-medium'
                              : prop.status === 'Under Maintenance'
                              ? 'text-[#D97706] font-medium'
                              : 'text-slate-700 font-medium'
                          }
                        >
                          {prop.status}
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 leading-snug">
                        {prop.name}
                      </h3>

                      <p className="mt-2 text-sm text-slate-600 line-clamp-2 flex-1">
                        {prop.description}
                      </p>

                      <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                        <div>
                          <div className="font-mono-tabular text-lg font-bold text-slate-900">
                            {formatNaira(prop.rentalPrice)}
                          </div>
                          <div className="text-xs text-slate-500">
                            {prop.rentalPeriod} · {prop.bedrooms > 0 ? `${prop.bedrooms} Bed / ` : ''}
                            {prop.bathrooms} Bath
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openPropertyDetail(prop)}
                          className="px-3.5 py-2 text-xs font-semibold text-[#0F4C3A] border border-[#0F4C3A]/30 hover:bg-[#0F4C3A] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Inspect Details
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Services & Capabilities */}
          <section className="bg-white border-y border-slate-200 py-16">
            <div className="max-w-7xl mx-auto px-6">
              <div className="max-w-2xl mb-10">
                <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
                  Built for Nigerian property operations from enquiry to expense ledger
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Every stage of residential and commercial asset management stays accountable in one PostgreSQL system of record.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="p-6 border border-slate-200 rounded-xl bg-[#F8F9FA]">
                  <div className="text-xs font-mono-tabular text-[#0F4C3A] font-semibold">01</div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                    Tenancy &amp; Fee Administration
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Track annual and monthly leases, agency and legal fees, caution deposits, service charges, and automated 45-day renewal reminders.
                  </p>
                </div>

                <div className="p-6 border border-slate-200 rounded-xl bg-[#F8F9FA]">
                  <div className="text-xs font-mono-tabular text-[#0F4C3A] font-semibold">02</div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                    Maintenance &amp; Contractor Dispatch
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Match vetted Lagos and Abuja contractors by trade, location, and availability while logging attendance, parts, and completion evidence.
                  </p>
                </div>

                <div className="p-6 border border-slate-200 rounded-xl bg-[#F8F9FA]">
                  <div className="text-xs font-mono-tabular text-[#0F4C3A] font-semibold">03</div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                    Landlord Approvals &amp; Reporting
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Require explicit quotation sign-off before repairs proceed, reconcile actual NGN expenses, and export portfolio CSV reports anytime.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Attributable Testimonials & FAQs */}
          <section className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-6 space-y-6">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                What portfolio owners &amp; managers report
              </h2>
              <blockquote className="p-6 bg-white border border-slate-200 rounded-xl">
                <p className="text-sm text-slate-700 leading-relaxed">
                  “Before centralising our Ikoyi and Victoria Island units in PropertyFlow, contractor quotes lived in scattered chats. Now every quotation, landlord approval, and repair invoice reconciles against the exact unit ledger.”
                </p>
                <footer className="mt-4 text-xs text-slate-500">
                  <span className="font-semibold text-slate-900">Adewale Adesanya</span> · Portfolio Director, Atlantic Crest Estates (Victoria Island, Lagos)
                </footer>
              </blockquote>
              <blockquote className="p-6 bg-white border border-slate-200 rounded-xl">
                <p className="text-sm text-slate-700 leading-relaxed">
                  “Automated 45-day tenancy expiry notifications eliminated late renewal conversations across our Maitama and Wuse residential portfolio.”
                </p>
                <footer className="mt-4 text-xs text-slate-500">
                  <span className="font-semibold text-slate-900">Hauwa Mohammed</span> · Head of Facilities, Northern Crescent Holdings (Maitama, Abuja)
                </footer>
              </blockquote>
            </div>

            <div className="lg:col-span-6">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 mb-6">
                Frequently asked questions
              </h2>
              <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-xl">
                {FAQS.map((item) => (
                  <div key={item.q} className="p-5">
                    <h3 className="font-display text-sm font-semibold text-slate-900">{item.q}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Direct Property Enquiry Section */}
          <section className="bg-white border-t border-slate-200 py-16">
            <div className="max-w-4xl mx-auto px-6">
              <div className="mb-8">
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Submit a Property Enquiry
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Receive a unique reference immediately and connect with a PropertyFlow leasing manager.
                </p>
              </div>
              <form
                onSubmit={(e) => handleEnquirySubmit(e, 'Property Enquiry')}
                className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    type="text"
                    value={enquiryForm.fullName}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, fullName: e.target.value })}
                    placeholder="e.g. Chinedu Okonkwo"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                  <input
                    required
                    type="email"
                    value={enquiryForm.email}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                    placeholder="name@company.ng"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone (+234)</label>
                  <input
                    required
                    type="tel"
                    value={enquiryForm.phone}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                    placeholder="+234 803 123 4567"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Property of Interest</label>
                  <select
                    value={enquiryForm.propertyOfInterest}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, propertyOfInterest: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  >
                    <option value="">General Search / Any Matching Unit</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} ({formatNaira(p.rentalPrice)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Location</label>
                  <input
                    type="text"
                    value={enquiryForm.preferredLocation}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, preferredLocation: e.target.value })}
                    placeholder="Lekki Phase 1, Lagos"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Annual Budget (₦ NGN)</label>
                  <input
                    type="number"
                    value={enquiryForm.budget}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, budget: e.target.value })}
                    placeholder="15000000"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono-tabular focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Viewing Date</label>
                  <input
                    type="date"
                    value={enquiryForm.preferredViewingDate}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, preferredViewingDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Additional Requirements</label>
                  <textarea
                    rows={3}
                    value={enquiryForm.requirements}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, requirements: e.target.value })}
                    placeholder="Bedrooms, parking bays, power backup requirements, or move-in timeline..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>

                {enquiryError && (
                  <div className="md:col-span-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {enquiryError}
                  </div>
                )}
                {enquirySuccessRef && (
                  <div className="md:col-span-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Enquiry submitted successfully. Reference:{' '}
                      <strong className="font-mono-tabular">{enquirySuccessRef}</strong>
                    </span>
                  </div>
                )}

                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingEnquiry}
                    className="px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3B2D] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {submittingEnquiry ? 'Submitting...' : 'Submit Property Enquiry'}
                  </button>
                </div>
              </form>
            </div>
          </section>
        </main>
      )}

      {/* =================================================================== */}
      {/* VIEW: PROPERTY LISTINGS */}
      {/* =================================================================== */}
      {view === 'listings' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10">
          <div className="mb-8">
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Verified Property Listings
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Filter verified residential and commercial inventory across Nigeria.
            </p>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchListings()}
                placeholder="Search Lekki, Ikoyi, Maitama..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
              />
            </div>

            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Cities</option>
              {MAJOR_NIGERIAN_CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Property Types</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <select
              value={bedroomFilter}
              onChange={(e) => setBedroomFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Any Bedrooms</option>
              <option value="1">1+ Beds</option>
              <option value="2">2+ Beds</option>
              <option value="3">3+ Beds</option>
              <option value="4">4+ Beds</option>
            </select>

            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Any Status</option>
                {PROPERTY_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={fetchListings}
                className="px-3 py-2 bg-[#0F4C3A] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
            </div>
          </div>

          {/* Max Price Quick Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6 text-xs text-slate-600">
            <div className="flex items-center gap-2 flex-wrap">
              <span>Max Rent:</span>
              {[
                { label: 'Any', val: '' },
                { label: '₦12M', val: '12000000' },
                { label: '₦20M', val: '20000000' },
                { label: '₦35M', val: '35000000' },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setMaxPriceFilter(opt.val)}
                  className={`px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer ${
                    maxPriceFilter === opt.val
                      ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="font-mono-tabular">
              {properties.length} {properties.length === 1 ? 'listing' : 'listings'} matched
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm font-medium text-slate-800">No properties match your current filters.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCityFilter('');
                  setTypeFilter('');
                  setBedroomFilter('');
                  setStatusFilter('');
                  setMaxPriceFilter('');
                }}
                className="mt-4 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {properties.map((prop) => (
                <article
                  key={prop.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <PropertyImage src={prop.photos[0]} alt={prop.name} className="w-full h-52 object-cover" />
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono-tabular">{prop.reference}</span>
                      <span aria-hidden="true">·</span>
                      <span>{prop.neighbourhood}, {prop.city}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-800">{prop.status}</span>
                    </div>
                    <h2 className="mt-2 font-display text-lg font-semibold text-slate-900">{prop.name}</h2>
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2 flex-1">{prop.description}</p>
                    <div className="mt-3 text-xs text-slate-500">
                      {prop.features.slice(0, 3).join(' · ')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-mono-tabular text-lg font-bold text-slate-900">
                          {formatNaira(prop.rentalPrice)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {prop.rentalPeriod} · {prop.bedrooms} Beds · {prop.bathrooms} Baths
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openPropertyDetail(prop)}
                        className="px-3.5 py-2 bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Property
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </main>
      )}

      {/* =================================================================== */}
      {/* VIEW: PROPERTY DETAIL PAGE */}
      {/* =================================================================== */}
      {view === 'detail' && selectedProperty && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10">
          <button
            type="button"
            onClick={() => setView('listings')}
            className="text-xs font-semibold text-[#0F4C3A] hover:underline mb-6 inline-block cursor-pointer"
          >
            ← Back to all listings
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                <PropertyImage
                  src={selectedProperty.photos[0]}
                  alt={selectedProperty.name}
                  className="w-full h-80 lg:h-[420px] object-cover"
                />
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                  <span className="font-mono-tabular">{selectedProperty.reference}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedProperty.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedProperty.propertyType}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#0F4C3A]">{selectedProperty.status}</span>
                </div>
                <h1 className="mt-2 font-display text-2xl lg:text-3xl font-bold text-slate-900">
                  {selectedProperty.name}
                </h1>
                <p className="mt-2 text-sm text-slate-600 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    {selectedProperty.address}, {selectedProperty.neighbourhood}, {selectedProperty.city},{' '}
                    {selectedProperty.state}
                  </span>
                </p>

                <p className="mt-5 text-sm text-slate-700 leading-relaxed">{selectedProperty.description}</p>

                <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Base Rent ({selectedProperty.rentalPeriod})</div>
                    <div className="font-mono-tabular text-base font-bold text-slate-900 mt-0.5">
                      {formatNaira(selectedProperty.rentalPrice)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Service Charge</div>
                    <div className="font-mono-tabular text-base font-semibold text-slate-900 mt-0.5">
                      {formatNaira(selectedProperty.serviceCharge)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Caution Deposit</div>
                    <div className="font-mono-tabular text-base font-semibold text-slate-900 mt-0.5">
                      {formatNaira(selectedProperty.cautionDeposit)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Agency &amp; Legal</div>
                    <div className="font-mono-tabular text-base font-semibold text-slate-900 mt-0.5">
                      {selectedProperty.agencyFeePercent}% / {selectedProperty.legalFeePercent}%
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-slate-200">
                  <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">
                    Property Features
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm text-slate-700">
                    {selectedProperty.features.map((feat) => (
                      <div key={feat} className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#0F4C3A] shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Schedule Viewing + Submit Enquiry */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Request a Viewing
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Schedule an escorted inspection with a PropertyFlow leasing officer.
                </p>
                <form onSubmit={handleViewingSubmit} className="mt-4 space-y-3">
                  <input
                    required
                    type="text"
                    placeholder="Full Name"
                    value={viewingForm.applicantName}
                    onChange={(e) => setViewingForm({ ...viewingForm, applicantName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email Address"
                    value={viewingForm.applicantEmail}
                    onChange={(e) => setViewingForm({ ...viewingForm, applicantEmail: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    type="tel"
                    placeholder="Phone (+234 803...)"
                    value={viewingForm.applicantPhone}
                    onChange={(e) => setViewingForm({ ...viewingForm, applicantPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      type="date"
                      value={viewingForm.preferredDate}
                      onChange={(e) => setViewingForm({ ...viewingForm, preferredDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <select
                      value={viewingForm.preferredTime}
                      onChange={(e) => setViewingForm({ ...viewingForm, preferredTime: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option>10:00 AM</option>
                      <option>11:00 AM</option>
                      <option>02:00 PM</option>
                      <option>04:00 PM</option>
                    </select>
                  </div>
                  {viewingError && (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                      {viewingError}
                    </p>
                  )}
                  {viewingSuccessRef && (
                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                      Viewing requested. Reference: <strong className="font-mono-tabular">{viewingSuccessRef}</strong>
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={submittingViewing}
                    className="w-full py-2.5 bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {submittingViewing ? 'Booking...' : 'Request Viewing'}
                  </button>
                </form>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Property Enquiry
                </h2>
                <form
                  onSubmit={(e) => handleEnquirySubmit(e, 'Property Enquiry')}
                  className="mt-4 space-y-3"
                >
                  <input
                    required
                    type="text"
                    placeholder="Full Name"
                    value={enquiryForm.fullName}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email Address"
                    value={enquiryForm.email}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    type="tel"
                    placeholder="Phone (+234...)"
                    value={enquiryForm.phone}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <textarea
                    rows={3}
                    placeholder="Questions on lease terms, service charge, or corporate tenancy..."
                    value={enquiryForm.requirements}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, requirements: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {enquiryError && (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                      {enquiryError}
                    </p>
                  )}
                  {enquirySuccessRef && (
                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                      Enquiry logged. Reference: <strong className="font-mono-tabular">{enquirySuccessRef}</strong>
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={submittingEnquiry}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {submittingEnquiry ? 'Sending...' : 'Send Property Enquiry'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* =================================================================== */}
      {/* VIEW: LANDLORD SERVICES */}
      {/* =================================================================== */}
      {view === 'landlords' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 space-y-12">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900">
              End-to-end management for Nigerian property owners &amp; institutional landlords
            </h1>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Protect yield, maintain building standards, and retain transparent oversight across every property in Lagos, Abuja, Port Harcourt, and beyond.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Building2,
                title: 'Property & Rental Administration',
                desc: 'Full management agreements, NGN rent roll administration, agency/legal fee schedules, and service charge budgeting.',
              },
              {
                icon: ShieldCheck,
                title: 'Tenant Vetting & Tenancy Tracking',
                desc: 'Employer verification, emergency contacts, digital document records, and automated renewal/expiry alerts.',
              },
              {
                icon: Wrench,
                title: 'Inspections & Maintenance Control',
                desc: 'Periodic condition inspections that generate work orders, contractor quotations, and mandatory landlord expenditure approvals.',
              },
            ].map((item) => (
              <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-6">
                <item.icon className="w-5 h-5 text-[#0F4C3A]" />
                <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">{item.title}</h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-3xl">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Landlord Management Enquiry
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Tell us about your property or portfolio to receive a management proposal.
            </p>
            <form
              onSubmit={(e) => handleEnquirySubmit(e, 'Landlord Service')}
              className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <input
                required
                type="text"
                placeholder="Full Name or Company"
                value={enquiryForm.fullName}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, fullName: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                required
                type="email"
                placeholder="Email Address"
                value={enquiryForm.email}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                required
                type="tel"
                placeholder="Phone (+234...)"
                value={enquiryForm.phone}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <select
                value={enquiryForm.preferredLocation}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, preferredLocation: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {NIGERIAN_STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <textarea
                rows={3}
                placeholder="Describe unit count, property types, and management goals..."
                value={enquiryForm.requirements}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, requirements: e.target.value })}
                className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {enquiryError && (
                <div className="sm:col-span-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                  {enquiryError}
                </div>
              )}
              {enquirySuccessRef && (
                <div className="sm:col-span-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                  Landlord enquiry submitted. Reference: <strong className="font-mono-tabular">{enquirySuccessRef}</strong>
                </div>
              )}
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={submittingEnquiry}
                  className="px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {submittingEnquiry ? 'Submitting...' : 'Request Landlord Onboarding'}
                </button>
              </div>
            </form>
          </div>
        </main>
      )}

      {/* =================================================================== */}
      {/* VIEW: CONTACT PAGE */}
      {/* =================================================================== */}
      {view === 'contact' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6">
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Contact PropertyFlow
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Reach our Lagos and Abuja operations desks for portfolio onboarding, corporate leases, or contractor accreditation.
            </p>
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#0F4C3A] mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-900">Lagos Head Office</div>
                  <div>14 Adeola Odeku Street, Victoria Island, Lagos</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#0F4C3A] mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-900">Abuja Regional Desk</div>
                  <div>22 Mississippi Street, Maitama, FCT Abuja</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#0F4C3A] shrink-0" />
                <span className="font-mono-tabular">+234 800 776 7378</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#0F4C3A] shrink-0" />
                <span>operations@propertyflow.ng</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8">
            <h2 className="font-display text-xl font-bold text-slate-900">Send a Direct Message</h2>
            <form
              onSubmit={(e) => handleEnquirySubmit(e, 'Contact Form')}
              className="mt-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  required
                  type="text"
                  placeholder="Full Name"
                  value={enquiryForm.fullName}
                  onChange={(e) => setEnquiryForm({ ...enquiryForm, fullName: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  required
                  type="email"
                  placeholder="Email Address"
                  value={enquiryForm.email}
                  onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <input
                required
                type="tel"
                placeholder="Phone (+234...)"
                value={enquiryForm.phone}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <textarea
                required
                rows={4}
                placeholder="How can our property management team assist you?"
                value={enquiryForm.requirements}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, requirements: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {enquiryError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                  {enquiryError}
                </div>
              )}
              {enquirySuccessRef && (
                <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                  Message recorded. Reference: <strong className="font-mono-tabular">{enquirySuccessRef}</strong>
                </div>
              )}
              <button
                type="submit"
                disabled={submittingEnquiry}
                className="px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {submittingEnquiry ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </main>
      )}

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-semibold text-slate-900">PropertyFlow</span> · Nigerian Property &amp; Maintenance Operations
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setView('listings')} className="hover:text-slate-900 cursor-pointer">
              Listings
            </button>
            <button type="button" onClick={() => setView('landlords')} className="hover:text-slate-900 cursor-pointer">
              Landlord Services
            </button>
            <button type="button" onClick={() => setView('contact')} className="hover:text-slate-900 cursor-pointer">
              Contact
            </button>
            <button type="button" onClick={onOpenAuth} className="hover:text-slate-900 cursor-pointer">
              Staff &amp; Client Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
