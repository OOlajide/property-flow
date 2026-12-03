import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  users,
  landlords,
  properties,
  tenants,
  tenancies,
  enquiries,
  viewings,
  inspections,
  contractors,
  maintenanceRequests,
  contractorAssignments,
  quotations,
  approvals,
  expenses,
  supportTickets,
  communications,
  notifications,
  marketResearchListings,
  propertyActivityHistory,
} from './schema.ts';
import { hashPassword } from '../lib/auth-crypto.ts';

function getDemoPassword(): string {
  return process.env.DEMO_USER_PASSWORD?.trim() || 'PropertyFlow#2026';
}

export async function ensureSeedData(): Promise<{ seeded: boolean }> {
  const [{ value: existingUsers }] = await db.select({ value: count() }).from(users);
  const [{ value: existingProps }] = await db.select({ value: count() }).from(properties);
  if (existingUsers > 0 && existingProps > 0) {
    return { seeded: false };
  }

  const demoPassHash = hashPassword(getDemoPassword());

  // 1. Users for all 5 roles (clear demonstration identities)
  const demoUsersSeed = [
    {
      uid: 'demo-admin-001',
      email: 'admin@propertyflow.ng',
      fullName: 'Tunde Adeyemi',
      phone: '+234 803 410 2201',
      role: 'Administrator',
      passwordHash: demoPassHash,
      isDemo: true,
    },
    {
      uid: 'demo-manager-001',
      email: 'manager@propertyflow.ng',
      fullName: 'Chidinma Okafor',
      phone: '+234 809 512 3304',
      role: 'Property Manager',
      passwordHash: demoPassHash,
      isDemo: true,
    },
    {
      uid: 'demo-landlord-001',
      email: 'landlord@propertyflow.ng',
      fullName: 'Alhaji Musa Danjuma',
      phone: '+234 802 774 8810',
      role: 'Landlord',
      passwordHash: demoPassHash,
      isDemo: true,
    },
    {
      uid: 'demo-tenant-001',
      email: 'tenant@propertyflow.ng',
      fullName: 'Ngozi Eze-Okoro',
      phone: '+234 816 204 5519',
      role: 'Tenant',
      passwordHash: demoPassHash,
      isDemo: true,
    },
    {
      uid: 'demo-contractor-001',
      email: 'contractor@propertyflow.ng',
      fullName: 'Ibrahim Bello',
      phone: '+234 805 639 1122',
      role: 'Contractor',
      passwordHash: demoPassHash,
      isDemo: true,
    },
  ];

  for (const u of demoUsersSeed) {
    await db
      .insert(users)
      .values(u)
      .onConflictDoNothing({ target: users.email });
  }

  const allUsers = await db.select().from(users);
  const byEmail = new Map(allUsers.map((u) => [u.email, u]));
  const adminUser = byEmail.get('admin@propertyflow.ng')!;
  const managerUser = byEmail.get('manager@propertyflow.ng')!;
  const landlordUser = byEmail.get('landlord@propertyflow.ng')!;
  const tenantUser = byEmail.get('tenant@propertyflow.ng')!;
  const contractorUser = byEmail.get('contractor@propertyflow.ng')!;

  // 2. Landlords
  const landlordSeeds = [
    {
      userId: landlordUser.id,
      reference: 'LND-2026-001',
      fullName: 'Alhaji Musa Danjuma (Demo)',
      email: 'landlord@propertyflow.ng',
      phone: '+234 802 774 8810',
      address: '14 Bourdillon Road, Old Ikoyi',
      city: 'Lagos',
      state: 'Lagos',
      managementAgreementRef: 'PMA-LAG-2026-01',
      managementFeePercent: 10,
      agreementStartDate: '2025-01-15',
      notes: 'Demonstration landlord portfolio across Ikoyi, Victoria Island, and Maitama.',
      isDemo: true,
    },
    {
      userId: null,
      reference: 'LND-2026-002',
      fullName: 'Chief Folake Balogun Estates (Demo)',
      email: 'estates.balogun@demo.propertyflow.ng',
      phone: '+234 803 881 4402',
      address: '7 Oduduwa Crescent, Ikeja GRA',
      city: 'Lagos',
      state: 'Lagos',
      managementAgreementRef: 'PMA-LAG-2026-02',
      managementFeePercent: 10,
      agreementStartDate: '2025-04-01',
      notes: 'Residential terrace and Lekki duplex holdings.',
      isDemo: true,
    },
    {
      userId: null,
      reference: 'LND-2026-003',
      fullName: 'Dr. Emeka Nwosu Holdings (Demo)',
      email: 'nwosu.holdings@demo.propertyflow.ng',
      phone: '+234 806 312 7745',
      address: '22 Mississippi Street, Maitama',
      city: 'Abuja',
      state: 'FCT Abuja',
      managementAgreementRef: 'PMA-ABJ-2026-03',
      managementFeePercent: 8,
      agreementStartDate: '2025-06-10',
      notes: 'Abuja and Port Harcourt residential & commercial assets.',
      isDemo: true,
    },
  ];

  for (const l of landlordSeeds) {
    await db.insert(landlords).values(l).onConflictDoNothing({ target: landlords.reference });
  }
  const allLandlords = await db.select().from(landlords);
  const landlordByRef = new Map(allLandlords.map((l) => [l.reference, l]));

  // 3. Properties (using our 6 generated high-res architectural assets)
  const propertySeeds = [
    {
      reference: 'PF-LAG-001',
      name: 'Kolawole Lagoon Residences — Unit 4B',
      description:
        'Spacious 3-bedroom luxury apartment overlooking the Kuramo waters in Victoria Island. Features 24-hour dual-generator power, treated borehole water, dedicated concierge, and covered two-car parking.',
      address: '18 Akin Adesola Street, Victoria Island',
      neighbourhood: 'Victoria Island',
      city: 'Lagos',
      state: 'Lagos',
      category: 'Residential',
      propertyType: 'Apartment / Flat',
      bedrooms: 3,
      bathrooms: 4,
      features: [
        '24/7 Power Supply',
        'Treated Borehole Water',
        'Armed Perimeter Security',
        'Swimming Pool',
        'Elevator Access',
        'Fitted Kitchen',
      ],
      photos: ['/src/assets/images/hero_lagos_residence_1796323276347.jpg'],
      documents: [{ name: 'Certificate of Occupancy (Copy)', type: 'Title Document' }],
      rentalPrice: 18500000,
      rentalPeriod: 'Annual',
      agencyFeePercent: 10,
      legalFeePercent: 10,
      cautionDeposit: 1500000,
      serviceCharge: 2800000,
      landlordId: landlordByRef.get('LND-2026-001')!.id,
      status: 'Occupied',
      isFeatured: true,
      isDemo: true,
    },
    {
      reference: 'PF-LAG-002',
      name: 'Admiralty Contemporary Detached Duplex',
      description:
        'Newly built 4-bedroom detached duplex with one-room boys quarters (BQ) in Lekki Phase 1. Designed with teak louvers, expansive living room, home office, and interlocking stone compound.',
      address: '9 Chief Collins Uchidiuno Street, Lekki Phase 1',
      neighbourhood: 'Lekki',
      city: 'Lagos',
      state: 'Lagos',
      category: 'Residential',
      propertyType: 'Detached Duplex',
      bedrooms: 4,
      bathrooms: 5,
      features: [
        'Boys Quarters (BQ)',
        'Solar Inverter Ready',
        'Stamped Concrete Compound',
        'Gated Estate Security',
        'En-suite Bedrooms',
      ],
      photos: ['/src/assets/images/prop_lekki_duplex_1796323277429.jpg'],
      documents: [{ name: 'Deed of Assignment', type: 'Legal' }],
      rentalPrice: 15000000,
      rentalPeriod: 'Annual',
      agencyFeePercent: 10,
      legalFeePercent: 10,
      cautionDeposit: 1200000,
      serviceCharge: 1200000,
      landlordId: landlordByRef.get('LND-2026-002')!.id,
      status: 'Available',
      isFeatured: true,
      isDemo: true,
    },
    {
      reference: 'PF-LAG-003',
      name: 'Bourdillon Waterfront Penthouse',
      description:
        'Top-floor 4-bedroom waterfront penthouse in Old Ikoyi with uninterrupted lagoon views, double-height reception, private terrace, and dedicated domestic staff quarters.',
      address: '26 Bourdillon Road, Ikoyi',
      neighbourhood: 'Ikoyi',
      city: 'Lagos',
      state: 'Lagos',
      category: 'Residential',
      propertyType: 'Penthouse',
      bedrooms: 4,
      bathrooms: 5,
      features: [
        'Waterfront View',
        'Private Terrace',
        'Central Air Conditioning',
        '24/7 Power & Concierge',
        'Gym & Pool',
      ],
      photos: ['/src/assets/images/prop_ikoyi_penthouse_1796323277421.jpg'],
      documents: [{ name: 'Governor Consent Record', type: 'Title Document' }],
      rentalPrice: 32000000,
      rentalPeriod: 'Annual',
      agencyFeePercent: 10,
      legalFeePercent: 10,
      cautionDeposit: 3000000,
      serviceCharge: 4500000,
      landlordId: landlordByRef.get('LND-2026-001')!.id,
      status: 'Available',
      isFeatured: true,
      isDemo: true,
    },
    {
      reference: 'PF-ABJ-004',
      name: 'Maitama Diplomatic Sandstone Villa',
      description:
        'Prestigious 5-bedroom detached villa in Maitama, Abuja, featuring expansive manicured grounds, two-room guest chalet, shaded veranda, and full solar-hybrid backup system.',
      address: '11 Ganges Street, Maitama',
      neighbourhood: 'Maitama',
      city: 'Abuja',
      state: 'FCT Abuja',
      category: 'Residential',
      propertyType: 'Detached Duplex',
      bedrooms: 5,
      bathrooms: 6,
      features: [
        'Guest Chalet',
        'Solar Hybrid System',
        'Mature Landscaped Garden',
        'CCTV Perimeter',
        '4-Car Garage',
      ],
      photos: ['/src/assets/images/prop_maitama_villa_1796323277578.jpg'],
      documents: [{ name: 'FCDA Right of Occupancy', type: 'Title Document' }],
      rentalPrice: 28000000,
      rentalPeriod: 'Annual',
      agencyFeePercent: 10,
      legalFeePercent: 10,
      cautionDeposit: 2500000,
      serviceCharge: 2200000,
      landlordId: landlordByRef.get('LND-2026-003')!.id,
      status: 'Occupied',
      isFeatured: true,
      isDemo: true,
    },
    {
      reference: 'PF-LAG-005',
      name: 'Heritage Tower Commercial Floor — Wing A',
      description:
        'Grade-A 420 sqm open-plan commercial office suite on Adeola Odeku, Victoria Island. Includes fibre-optic backbone, central HVAC, access-controlled reception, and 8 reserved bays.',
      address: '45 Adeola Odeku Street, Victoria Island',
      neighbourhood: 'Victoria Island',
      city: 'Lagos',
      state: 'Lagos',
      category: 'Commercial',
      propertyType: 'Office Suite',
      bedrooms: 0,
      bathrooms: 4,
      features: [
        'Grade-A Office',
        'Fibre Internet Ready',
        '24/7 Power & Central HVAC',
        'Access Control',
        '8 Parking Bays',
      ],
      photos: ['/src/assets/images/prop_vi_commercial_1796323277496.jpg'],
      documents: [{ name: 'Commercial Lease Template', type: 'Agreement' }],
      rentalPrice: 3600000,
      rentalPeriod: 'Monthly',
      agencyFeePercent: 10,
      legalFeePercent: 10,
      cautionDeposit: 3600000,
      serviceCharge: 850000,
      landlordId: landlordByRef.get('LND-2026-001')!.id,
      status: 'Under Maintenance',
      isFeatured: true,
      isDemo: true,
    },
    {
      reference: 'PF-LAG-006',
      name: 'Ikeja GRA Brick & Render Terrace',
      description:
        'Well-maintained 4-bedroom terrace townhome in a quiet, tree-lined close in Ikeja GRA. Fifteen minutes from Murtala Muhammed International Airport with 24-hour estate security.',
      address: '4 Sobo Arobiodu Street, Ikeja GRA',
      neighbourhood: 'Ikeja',
      city: 'Lagos',
      state: 'Lagos',
      category: 'Residential',
      propertyType: 'Terrace Townhome',
      bedrooms: 4,
      bathrooms: 4,
      features: [
        'Estate Security',
        'Dedicated Transformer',
        'Private Balcony',
        'Fitted Wardrobes',
        'Water Treatment Plant',
      ],
      photos: ['/src/assets/images/prop_ikeja_terrace_1796323277779.jpg'],
      documents: [{ name: 'Estate Service Rules', type: 'Operations' }],
      rentalPrice: 11500000,
      rentalPeriod: 'Annual',
      agencyFeePercent: 10,
      legalFeePercent: 10,
      cautionDeposit: 1000000,
      serviceCharge: 950000,
      landlordId: landlordByRef.get('LND-2026-002')!.id,
      status: 'Available',
      isFeatured: true,
      isDemo: true,
    },
  ];

  for (const p of propertySeeds) {
    await db.insert(properties).values(p).onConflictDoNothing({ target: properties.reference });
  }
  const allProperties = await db.select().from(properties);
  const propByRef = new Map(allProperties.map((p) => [p.reference, p]));

  // 4. Tenants
  const tenantSeeds = [
    {
      userId: tenantUser.id,
      reference: 'TNT-2026-001',
      fullName: 'Ngozi Eze-Okoro (Demo)',
      email: 'tenant@propertyflow.ng',
      phone: '+234 816 204 5519',
      emergencyContactName: 'Chukwuemeka Eze',
      emergencyContactPhone: '+234 803 119 4820',
      employerOrBusiness: 'Meridian West Africa Advisory, Victoria Island',
      documents: [{ name: 'Tenancy Offer & KYC Pack', type: 'Onboarding' }],
      isDemo: true,
    },
    {
      userId: null,
      reference: 'TNT-2026-002',
      fullName: 'Adebayo Ogunleye (Demo)',
      email: 'adebayo.ogunleye@demo.propertyflow.ng',
      phone: '+234 805 901 3341',
      emergencyContactName: 'Funke Ogunleye',
      emergencyContactPhone: '+234 802 440 1982',
      employerOrBusiness: 'Sahel Infrastructure Partners, Abuja',
      documents: [{ name: 'Signed Lease Agreement', type: 'Lease' }],
      isDemo: true,
    },
  ];

  for (const t of tenantSeeds) {
    await db.insert(tenants).values(t).onConflictDoNothing({ target: tenants.reference });
  }
  const allTenants = await db.select().from(tenants);
  const tenantByRef = new Map(allTenants.map((t) => [t.reference, t]));

  // 5. Tenancies (including one active and one expiring soon within 30 days for automation alerts!)
  const now = new Date();
  const in24Days = new Date(now.getTime() + 24 * 86400000).toISOString().slice(0, 10);
  const in220Days = new Date(now.getTime() + 220 * 86400000).toISOString().slice(0, 10);

  const tenancySeeds = [
    {
      reference: 'TEN-2026-001',
      propertyId: propByRef.get('PF-LAG-001')!.id,
      tenantId: tenantByRef.get('TNT-2026-001')!.id,
      startDate: '2026-07-15',
      endDate: in220Days,
      agreedRent: 18500000,
      rentalPeriod: 'Annual',
      agencyFee: 1850000,
      legalFee: 1850000,
      cautionDeposit: 1500000,
      serviceCharge: 2800000,
      paymentStatus: 'Paid',
      status: 'Active',
      notes: 'Annual corporate residential lease with 2-year renewal option.',
      isDemo: true,
    },
    {
      reference: 'TEN-2026-002',
      propertyId: propByRef.get('PF-ABJ-004')!.id,
      tenantId: tenantByRef.get('TNT-2026-002')!.id,
      startDate: '2025-12-28',
      endDate: in24Days,
      agreedRent: 28000000,
      rentalPeriod: 'Annual',
      agencyFee: 2800000,
      legalFee: 2800000,
      cautionDeposit: 2500000,
      serviceCharge: 2200000,
      paymentStatus: 'Paid',
      status: 'Expiring Soon',
      notes: 'Renewal notice sent ahead of expiration.',
      isDemo: true,
    },
  ];

  for (const ten of tenancySeeds) {
    await db.insert(tenancies).values(ten).onConflictDoNothing({ target: tenancies.reference });
  }

  // 6. Contractors
  const contractorSeeds = [
    {
      userId: contractorUser.id,
      reference: 'CTR-2026-001',
      name: 'Ibrahim Bello (Demo)',
      companyName: 'Bello Integrated MEP Services Ltd',
      email: 'contractor@propertyflow.ng',
      phone: '+234 805 639 1122',
      serviceCategories: ['Plumbing', 'Electrical', 'Appliances'],
      serviceLocations: ['Victoria Island', 'Ikoyi', 'Lekki', 'Ikeja'],
      workingHours: 'Mon-Sat 07:30 - 18:30',
      availability: 'Available',
      completedJobsCount: 14,
      missedAppointmentsCount: 0,
      rating: 5,
      isDemo: true,
    },
    {
      userId: null,
      reference: 'CTR-2026-002',
      name: 'Olusegun Martins (Demo)',
      companyName: 'Mainland Structural & Roofing Co.',
      email: 'segun.martins@demo.propertyflow.ng',
      phone: '+234 803 719 6050',
      serviceCategories: ['Roofing', 'Structural Issues', 'Painting', 'General Repairs'],
      serviceLocations: ['Ikeja', 'Gbagada', 'Magodo', 'Surulere', 'Yaba'],
      workingHours: 'Mon-Fri 08:00 - 17:30',
      availability: 'Available',
      completedJobsCount: 9,
      missedAppointmentsCount: 1,
      rating: 4,
      isDemo: true,
    },
    {
      userId: null,
      reference: 'CTR-2026-003',
      name: 'Sadiq Abdullahi (Demo)',
      companyName: 'Abuja Climate & Power Solutions',
      email: 'sadiq.abj@demo.propertyflow.ng',
      phone: '+234 809 422 8190',
      serviceCategories: ['Electrical', 'Appliances', 'General Repairs'],
      serviceLocations: ['Maitama', 'Wuse', 'Asokoro', 'Gwarinpa', 'Jabi'],
      workingHours: 'Mon-Sat 08:00 - 18:00',
      availability: 'Busy',
      completedJobsCount: 11,
      missedAppointmentsCount: 0,
      rating: 5,
      isDemo: true,
    },
  ];

  for (const c of contractorSeeds) {
    await db.insert(contractors).values(c).onConflictDoNothing({ target: contractors.reference });
  }
  const allContractors = await db.select().from(contractors);
  const contractorByRef = new Map(allContractors.map((c) => [c.reference, c]));

  // 7. Enquiries
  const enquirySeeds = [
    {
      reference: 'ENQ-2026-001',
      source: 'Property Enquiry',
      fullName: 'Kemi Adebisi (Demo)',
      email: 'kemi.adebisi@demo.propertyflow.ng',
      phone: '+234 803 552 9041',
      propertyId: propByRef.get('PF-LAG-002')!.id,
      propertyOfInterest: 'Admiralty Contemporary Detached Duplex',
      preferredLocation: 'Lekki Phase 1, Lagos',
      budget: 15500000,
      preferredViewingDate: new Date(now.getTime() + 3 * 86400000).toISOString().slice(0, 10),
      requirements: 'Looking for immediate move-in with inverter readiness and security post.',
      status: 'Viewing Scheduled',
      assignedToUserId: managerUser.id,
      staffNotes: 'Confirmed viewing with Lekki facility officer.',
      isDemo: true,
    },
    {
      reference: 'ENQ-2026-002',
      source: 'Landlord Service',
      fullName: 'Chief Babatunde Williams (Demo)',
      email: 'b.williams@demo.propertyflow.ng',
      phone: '+234 802 311 7760',
      propertyId: null,
      propertyOfInterest: '6-unit Terrace Block in Gbagada',
      preferredLocation: 'Gbagada, Lagos',
      budget: 9000000,
      preferredViewingDate: null,
      requirements: 'Seeking full end-to-end tenancy, maintenance, and annual service charge administration.',
      status: 'New',
      assignedToUserId: managerUser.id,
      staffNotes: null,
      isDemo: true,
    },
  ];

  for (const e of enquirySeeds) {
    await db.insert(enquiries).values(e).onConflictDoNothing({ target: enquiries.reference });
  }
  const allEnquiries = await db.select().from(enquiries);
  const enquiryByRef = new Map(allEnquiries.map((e) => [e.reference, e]));

  // 8. Viewings
  await db
    .insert(viewings)
    .values({
      reference: 'VIW-2026-001',
      enquiryId: enquiryByRef.get('ENQ-2026-001')!.id,
      propertyId: propByRef.get('PF-LAG-002')!.id,
      applicantName: 'Kemi Adebisi (Demo)',
      applicantEmail: 'kemi.adebisi@demo.propertyflow.ng',
      applicantPhone: '+234 803 552 9041',
      preferredDate: new Date(now.getTime() + 3 * 86400000).toISOString().slice(0, 10),
      preferredTime: '11:00 AM',
      assignedStaffId: managerUser.id,
      status: 'Confirmed',
      outcome: 'Client confirmed attendance via phone.',
      isDemo: true,
    })
    .onConflictDoNothing({ target: viewings.reference });

  // 9. Inspections
  await db
    .insert(inspections)
    .values({
      reference: 'INS-2026-001',
      propertyId: propByRef.get('PF-LAG-005')!.id,
      inspectionDate: new Date(now.getTime() - 4 * 86400000).toISOString().slice(0, 10),
      inspectorId: managerUser.id,
      inspectorName: 'Chidinma Okafor',
      findings: 'Main chiller compressor valve vibrating and hairline condensation leak on Wing A riser.',
      recommendedActions: 'Isolate riser branch and dispatch HVAC/electrical contractor for valve replacement.',
      photos: [],
      conditionRating: 'Needs Attention',
      isDemo: true,
    })
    .onConflictDoNothing({ target: inspections.reference });

  // 10. Maintenance Requests (including Urgent, Awaiting Approval, Completed)
  const maintenanceSeeds = [
    {
      reference: 'MNT-2026-001',
      propertyId: propByRef.get('PF-LAG-001')!.id,
      tenantId: tenantByRef.get('TNT-2026-001')!.id,
      reportedByUserId: tenantUser.id,
      title: 'Master Bathroom Pressure Pump & Heater Fault',
      description:
        'Hot water heater trips the sub-distribution breaker within two minutes and cold water pressure drops intermittently.',
      category: 'Plumbing',
      priority: 'Urgent',
      status: 'Awaiting Approval',
      photos: [],
      preferredAppointmentDate: new Date(now.getTime() + 1 * 86400000).toISOString().slice(0, 10),
      accessInstructions: 'Concierge holds spare key; call tenant 30 mins prior.',
      internalNotes: 'Contractor inspected; booster pump + thermostat assembly replacement quoted.',
      requiresApproval: true,
      dueDate: new Date(now.getTime() + 2 * 86400000).toISOString().slice(0, 10),
      isDemo: true,
    },
    {
      reference: 'MNT-2026-002',
      propertyId: propByRef.get('PF-LAG-005')!.id,
      tenantId: null,
      reportedByUserId: managerUser.id,
      title: 'Wing A HVAC Chiller Riser Valve Replacement',
      description: 'Generated from quarterly inspection: condensate drain and isolation valve replacement.',
      category: 'Electrical',
      priority: 'High',
      status: 'Work in Progress',
      photos: [],
      preferredAppointmentDate: now.toISOString().slice(0, 10),
      accessInstructions: 'Report to Heritage Tower Facility Security Desk.',
      internalNotes: 'Approved by landlord; contractor scheduled on site.',
      requiresApproval: true,
      dueDate: new Date(now.getTime() + 4 * 86400000).toISOString().slice(0, 10),
      isDemo: true,
    },
    {
      reference: 'MNT-2026-003',
      propertyId: propByRef.get('PF-ABJ-004')!.id,
      tenantId: tenantByRef.get('TNT-2026-002')!.id,
      reportedByUserId: managerUser.id,
      title: 'Solar Inverter Battery Bank Servicing',
      description: 'Routine electrolyte balancing and surge arrestor replacement.',
      category: 'Electrical',
      priority: 'Medium',
      status: 'Completed',
      photos: [],
      preferredAppointmentDate: new Date(now.getTime() - 10 * 86400000).toISOString().slice(0, 10),
      accessInstructions: 'Gate security will escort contractor to utility room.',
      internalNotes: 'Completed and signed off by Abuja facility liaison.',
      requiresApproval: true,
      dueDate: new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10),
      completedAt: new Date(now.getTime() - 8 * 86400000),
      isDemo: true,
    },
  ];

  for (const m of maintenanceSeeds) {
    await db
      .insert(maintenanceRequests)
      .values(m)
      .onConflictDoNothing({ target: maintenanceRequests.reference });
  }
  const allMaint = await db.select().from(maintenanceRequests);
  const maintByRef = new Map(allMaint.map((m) => [m.reference, m]));

  // 11. Contractor Assignments
  const [{ value: assignCount }] = await db.select({ value: count() }).from(contractorAssignments);
  if (assignCount === 0) {
    await db.insert(contractorAssignments).values([
      {
        maintenanceRequestId: maintByRef.get('MNT-2026-001')!.id,
        contractorId: contractorByRef.get('CTR-2026-001')!.id,
        assignedByUserId: managerUser.id,
        appointmentDate: new Date(now.getTime() + 1 * 86400000).toISOString().slice(0, 10),
        appointmentTime: '10:00 AM',
        attendanceStatus: 'Confirmed',
        workProgress: 'Diagnostic complete; quotation submitted for landlord approval before part swap.',
        partsRequired: 'Grundfos 1.5HP Booster Pump, 30L Ariston Thermostat',
        recommendations: 'Install dedicated 20A RCBO on heater circuit.',
        isActive: true,
      },
      {
        maintenanceRequestId: maintByRef.get('MNT-2026-002')!.id,
        contractorId: contractorByRef.get('CTR-2026-001')!.id,
        assignedByUserId: managerUser.id,
        appointmentDate: now.toISOString().slice(0, 10),
        appointmentTime: '09:30 AM',
        attendanceStatus: 'On Site',
        workProgress: 'Riser drained; installing brass isolation valve and insulating drain line.',
        partsRequired: '2-inch brass ball valve, armaflex lagging',
        recommendations: 'Schedule follow-up pressure test in 14 days.',
        isActive: true,
      },
    ]);
  }

  // 12. Quotations
  const quotationSeeds = [
    {
      reference: 'QUO-2026-001',
      maintenanceRequestId: maintByRef.get('MNT-2026-001')!.id,
      contractorId: contractorByRef.get('CTR-2026-001')!.id,
      submittedByUserId: contractorUser.id,
      jobDescription: 'Supply & install booster pump, Ariston thermostat element, and 20A RCBO protection.',
      quotedAmount: 385000,
      submissionDate: now.toISOString().slice(0, 10),
      supportingDocuments: [{ name: 'Proforma Invoice - Bello MEP.pdf', note: 'Includes 12-month warranty' }],
      status: 'Pending Approval',
    },
    {
      reference: 'QUO-2026-002',
      maintenanceRequestId: maintByRef.get('MNT-2026-002')!.id,
      contractorId: contractorByRef.get('CTR-2026-001')!.id,
      submittedByUserId: contractorUser.id,
      jobDescription: 'Wing A Chiller riser isolation valve and condensate drainage remediation.',
      quotedAmount: 640000,
      submissionDate: new Date(now.getTime() - 2 * 86400000).toISOString().slice(0, 10),
      supportingDocuments: [{ name: 'HVAC Parts Breakdown.pdf' }],
      status: 'Approved',
    },
    {
      reference: 'QUO-2026-003',
      maintenanceRequestId: maintByRef.get('MNT-2026-003')!.id,
      contractorId: contractorByRef.get('CTR-2026-003')!.id,
      submittedByUserId: managerUser.id,
      jobDescription: 'Solar inverter battery balancing and DC surge protector replacement.',
      quotedAmount: 290000,
      submissionDate: new Date(now.getTime() - 12 * 86400000).toISOString().slice(0, 10),
      supportingDocuments: [{ name: 'Abuja Climate Quote.pdf' }],
      status: 'Approved',
    },
  ];

  for (const q of quotationSeeds) {
    await db.insert(quotations).values(q).onConflictDoNothing({ target: quotations.reference });
  }
  const allQuotes = await db.select().from(quotations);
  const quoteByRef = new Map(allQuotes.map((q) => [q.reference, q]));

  // 13. Approvals
  const [{ value: appCount }] = await db.select({ value: count() }).from(approvals);
  if (appCount === 0) {
    await db.insert(approvals).values([
      {
        quotationId: quoteByRef.get('QUO-2026-002')!.id,
        maintenanceRequestId: maintByRef.get('MNT-2026-002')!.id,
        decidedByUserId: landlordUser.id,
        decision: 'Approved',
        comments: 'Approved for immediate execution to avoid tenant HVAC downtime.',
      },
      {
        quotationId: quoteByRef.get('QUO-2026-003')!.id,
        maintenanceRequestId: maintByRef.get('MNT-2026-003')!.id,
        decidedByUserId: managerUser.id,
        decision: 'Approved',
        comments: 'Within preventative maintenance budget.',
      },
    ]);
  }

  // 14. Expenses
  await db
    .insert(expenses)
    .values({
      reference: 'EXP-2026-001',
      propertyId: propByRef.get('PF-ABJ-004')!.id,
      maintenanceRequestId: maintByRef.get('MNT-2026-003')!.id,
      quotationId: quoteByRef.get('QUO-2026-003')!.id,
      contractorId: contractorByRef.get('CTR-2026-003')!.id,
      category: 'Electrical',
      description: 'Solar inverter battery bank servicing & DC surge arrestor replacement',
      approvedAmount: 290000,
      actualAmount: 285000,
      expenseDate: new Date(now.getTime() - 8 * 86400000).toISOString().slice(0, 10),
      recordedByUserId: managerUser.id,
      isDemo: true,
    })
    .onConflictDoNothing({ target: expenses.reference });

  // 15. Support Tickets
  await db
    .insert(supportTickets)
    .values({
      reference: 'SUP-2026-001',
      submittedByUserId: tenantUser.id,
      propertyId: propByRef.get('PF-LAG-001')!.id,
      category: 'Tenancy Enquiry',
      subject: 'Service charge breakdown for Q1 2027 diesel allocation',
      description: 'Kindly share the updated diesel and PHCN metering reconciliation sheet for Unit 4B.',
      priority: 'Medium',
      status: 'In Progress',
      assignedStaffId: managerUser.id,
      response: 'Finance team is compiling the generator run-hour log and will upload within 24 hours.',
      isDemo: true,
    })
    .onConflictDoNothing({ target: supportTickets.reference });

  // 16. Communications
  const [{ value: commCount }] = await db.select({ value: count() }).from(communications);
  if (commCount === 0) {
    await db.insert(communications).values([
      {
        userId: landlordUser.id,
        landlordId: landlordByRef.get('LND-2026-001')!.id,
        propertyId: propByRef.get('PF-LAG-001')!.id,
        maintenanceRequestId: maintByRef.get('MNT-2026-001')!.id,
        channel: 'In-App',
        direction: 'Outbound',
        subject: 'Quotation QUO-2026-001 awaiting landlord approval',
        message: 'Bello Integrated MEP submitted a ₦385,000 quotation for Unit 4B booster pump and water heater repair.',
        senderName: 'Chidinma Okafor',
      },
    ]);
  }

  // 17. Notifications
  const [{ value: notifCount }] = await db.select({ value: count() }).from(notifications);
  if (notifCount === 0) {
    await db.insert(notifications).values([
      {
        targetRole: 'Property Manager',
        type: 'urgent_maintenance',
        title: 'Urgent Maintenance: MNT-2026-001',
        message: 'Master Bathroom Pressure Pump fault reported at Kolawole Lagoon Residences — Unit 4B.',
        entityType: 'maintenance',
        entityId: maintByRef.get('MNT-2026-001')!.id,
        isRead: false,
      },
      {
        userId: landlordUser.id,
        targetRole: 'Landlord',
        type: 'quotation_approval',
        title: 'Quotation Awaiting Approval: ₦385,000',
        message: 'Quotation QUO-2026-001 for Unit 4B requires your approval before work proceeds.',
        entityType: 'quotation',
        entityId: quoteByRef.get('QUO-2026-001')!.id,
        isRead: false,
      },
      {
        targetRole: 'Administrator',
        type: 'tenancy_expiry',
        title: 'Tenancy Expiring Soon: TEN-2026-002',
        message: 'Maitama Diplomatic Sandstone Villa lease expires in 24 days.',
        entityType: 'tenancy',
        entityId: 2,
        isRead: false,
      },
    ]);
  }

  // 18. Market Research Listings (kept separate from verified PropertyFlow inventory)
  const marketSeeds = [
    {
      reference: 'MKT-2026-001',
      title: '4 Bedroom Detached Duplex in Lekki Phase 1',
      location: 'Lekki Phase 1',
      city: 'Lagos',
      state: 'Lagos',
      propertyType: 'Detached Duplex',
      bedrooms: 4,
      advertisedPrice: 16000000,
      rentalPeriod: 'Annual',
      features: ['BQ', 'Fitted Kitchen', '24h Security'],
      description: 'Publicly listed residential benchmark in Lekki Phase 1.',
      sourceUrl: 'https://public-listings-benchmark.example.ng/lekki-4bed-01',
      sourceDomain: 'public-listings-benchmark.example.ng',
      fingerprint: 'lekki-phase-1-detached-duplex-4-16000000',
      collectedDate: now.toISOString().slice(0, 10),
      reviewStatus: 'Reviewed',
      reviewedByUserId: managerUser.id,
      isDemo: true,
    },
    {
      reference: 'MKT-2026-002',
      title: '3 Bedroom Serviced Flat in Victoria Island',
      location: 'Victoria Island',
      city: 'Lagos',
      state: 'Lagos',
      propertyType: 'Apartment / Flat',
      bedrooms: 3,
      advertisedPrice: 19500000,
      rentalPeriod: 'Annual',
      features: ['Swimming Pool', '24/7 Power', 'Elevator'],
      description: 'Public benchmark comparable on Akin Adesola corridor.',
      sourceUrl: 'https://public-listings-benchmark.example.ng/vi-3bed-02',
      sourceDomain: 'public-listings-benchmark.example.ng',
      fingerprint: 'victoria-island-apartment-3-19500000',
      collectedDate: now.toISOString().slice(0, 10),
      reviewStatus: 'Pending Review',
      reviewedByUserId: null,
      isDemo: true,
    },
    {
      reference: 'MKT-2026-003',
      title: '4 Bedroom Terrace Duplex in Wuse II',
      location: 'Wuse',
      city: 'Abuja',
      state: 'FCT Abuja',
      propertyType: 'Terrace Townhome',
      bedrooms: 4,
      advertisedPrice: 14000000,
      rentalPeriod: 'Annual',
      features: ['Gated Compound', 'Solar Ready', 'BQ'],
      description: 'Abuja central residential rental benchmark.',
      sourceUrl: 'https://public-listings-benchmark.example.ng/wuse-4bed-03',
      sourceDomain: 'public-listings-benchmark.example.ng',
      fingerprint: 'wuse-terrace-townhome-4-14000000',
      collectedDate: now.toISOString().slice(0, 10),
      reviewStatus: 'Reviewed',
      reviewedByUserId: adminUser.id,
      isDemo: true,
    },
  ];

  for (const mk of marketSeeds) {
    await db
      .insert(marketResearchListings)
      .values(mk)
      .onConflictDoNothing({ target: marketResearchListings.fingerprint });
  }

  // 19. Property Activity History
  const [{ value: histCount }] = await db.select({ value: count() }).from(propertyActivityHistory);
  if (histCount === 0) {
    await db.insert(propertyActivityHistory).values([
      {
        propertyId: propByRef.get('PF-LAG-001')!.id,
        actorUserId: managerUser.id,
        actorName: 'Chidinma Okafor',
        activityType: 'Maintenance',
        summary: 'Urgent plumbing request MNT-2026-001 logged & contractor assigned',
        details: 'Quotation QUO-2026-001 (₦385,000) submitted for landlord approval.',
      },
      {
        propertyId: propByRef.get('PF-LAG-005')!.id,
        actorUserId: landlordUser.id,
        actorName: 'Alhaji Musa Danjuma',
        activityType: 'Approval',
        summary: 'Approved HVAC riser remediation quotation QUO-2026-002 (₦640,000)',
        details: 'Contractor currently on site executing repairs.',
      },
      {
        propertyId: propByRef.get('PF-ABJ-004')!.id,
        actorUserId: managerUser.id,
        actorName: 'Chidinma Okafor',
        activityType: 'Expense',
        summary: 'Recorded maintenance expense EXP-2026-001 (₦285,000)',
        details: 'Solar inverter battery bank servicing completed.',
      },
    ]);
  }

  return { seeded: true };
}

// Allow running directly via `npx tsx src/db/seed.ts`
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.ts');
if (isDirectRun) {
  import('dotenv/config').then(async () => {
    const res = await ensureSeedData();
    console.log('PropertyFlow seed result:', res);
    process.exit(0);
  });
}
