import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  approvals,
  communications,
  contractorAssignments,
  contractors,
  enquiries,
  expenses,
  inspections,
  landlords,
  maintenanceRequests,
  marketResearchListings,
  notifications,
  properties,
  propertyActivityHistory,
  quotations,
  supportTickets,
  tenancies,
  tenants,
  users,
  viewings,
} from '../../db/schema.ts';
import { ensureSeedData } from '../../db/seed.ts';
import { hashPassword, signSessionToken, verifyPassword } from '../../lib/auth-crypto.ts';
import {
  APPROVAL_STATUSES,
  isValidNigerianPhone,
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
  PROPERTY_STATUSES,
  SUPPORT_CATEGORIES,
  SUPPORT_STATUSES,
  TENANCY_STATUSES,
  USER_ROLES,
  VIEWING_STATUSES,
  type UserRole,
} from '../../lib/nigerianData.ts';
import {
  getUserEntityScope,
  requireAuth,
  requireRole,
  type AuthRequest,
} from '../middleware/auth.ts';
import {
  createNotification,
  logPropertyActivity,
  makeReference,
  runScheduledAutomationChecks,
} from '../services/automation.ts';
import { isRobotsAllowed, validatePublicUrl } from '../services/ssrfGuard.ts';

export const apiRouter = Router();

let seedInitialized = false;
let seedInFlight: Promise<void> | null = null;

async function ensureBootstrapped() {
  if (seedInitialized) return;
  if (!seedInFlight) {
    seedInFlight = ensureSeedData()
      .then(() => {
        seedInitialized = true;
      })
      .catch((err) => {
        console.error('Lazy seed initialization error:', err);
      })
      .finally(() => {
        seedInFlight = null;
      });
  }
  await seedInFlight;
}

apiRouter.use(async (req, _res, next) => {
  if (req.path !== '/health') {
    await ensureBootstrapped();
  }
  next();
});

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'PropertyFlow API', timestamp: new Date().toISOString() });
});

// ============================================================================
// 1. PUBLIC WEBSITE ENDPOINTS
// ============================================================================

apiRouter.get('/public/properties', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const state = String(req.query.state || '').trim();
    const city = String(req.query.city || '').trim();
    const propertyType = String(req.query.propertyType || '').trim();
    const category = String(req.query.category || '').trim();
    const status = String(req.query.status || '').trim();
    const bedrooms = Number(req.query.bedrooms || 0);
    const maxPrice = Number(req.query.maxPrice || 0);
    const featured = req.query.featured === 'true';

    const rows = await db.select().from(properties).orderBy(desc(properties.isFeatured), desc(properties.id));

    const filtered = rows.filter((p) => {
      if (featured && !p.isFeatured) return false;
      if (state && p.state !== state) return false;
      if (city && p.city.toLowerCase() !== city.toLowerCase()) return false;
      if (propertyType && p.propertyType !== propertyType) return false;
      if (category && p.category !== category) return false;
      if (status && p.status !== status) return false;
      if (bedrooms > 0 && p.bedrooms < bedrooms) return false;
      if (maxPrice > 0 && p.rentalPrice > maxPrice) return false;
      if (search) {
        const hay = `${p.name} ${p.address} ${p.neighbourhood} ${p.city} ${p.state} ${p.propertyType} ${p.description}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json(filtered);
  } catch (error) {
    console.error('Public properties fetch error:', error);
    res.status(500).json({ error: 'Unable to load property listings.' });
  }
});

apiRouter.get('/public/properties/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid property ID.' });
    }
    const [prop] = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
    if (!prop) {
      return res.status(404).json({ error: 'Property listing not found.' });
    }
    res.json(prop);
  } catch (error) {
    console.error('Public property detail error:', error);
    res.status(500).json({ error: 'Unable to load property details.' });
  }
});

const publicEnquirySchema = z.object({
  source: z.enum(['Property Enquiry', 'Landlord Service', 'Contact Form']).default('Property Enquiry'),
  fullName: z.string().trim().min(2, 'Full name is required.'),
  email: z.string().trim().email('Valid email address is required.'),
  phone: z
    .string()
    .trim()
    .refine(isValidNigerianPhone, 'Enter a valid Nigerian phone number (e.g. +234 803 123 4567 or 08031234567).'),
  propertyId: z.number().int().positive().nullable().optional(),
  propertyOfInterest: z.string().trim().optional(),
  preferredLocation: z.string().trim().optional(),
  budget: z.number().int().nonnegative().nullable().optional(),
  preferredViewingDate: z.string().trim().optional(),
  requirements: z.string().trim().optional(),
});

apiRouter.post('/public/enquiries', async (req, res) => {
  try {
    const parsed = publicEnquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid enquiry data.' });
    }

    const data = parsed.data;
    const reference = makeReference('ENQ');
    const [created] = await db
      .insert(enquiries)
      .values({
        reference,
        source: data.source,
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        propertyId: data.propertyId ?? null,
        propertyOfInterest: data.propertyOfInterest || null,
        preferredLocation: data.preferredLocation || null,
        budget: data.budget ?? null,
        preferredViewingDate: data.preferredViewingDate || null,
        requirements: data.requirements || null,
        status: 'New',
        isDemo: false,
      })
      .returning();

    await createNotification({
      targetRole: 'Property Manager',
      type: 'new_enquiry',
      title: `New ${data.source}: ${reference}`,
      message: `${data.fullName} submitted an enquiry${data.preferredLocation ? ` for ${data.preferredLocation}` : ''}.`,
      entityType: 'enquiry',
      entityId: created.id,
    });
    await createNotification({
      targetRole: 'Administrator',
      type: 'new_enquiry',
      title: `New ${data.source}: ${reference}`,
      message: `${data.fullName} (${data.phone}) requested follow-up.`,
      entityType: 'enquiry',
      entityId: created.id,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create enquiry error:', error);
    res.status(500).json({ error: 'Unable to submit enquiry right now.' });
  }
});

const publicViewingSchema = z.object({
  propertyId: z.number().int().positive(),
  applicantName: z.string().trim().min(2),
  applicantEmail: z.string().trim().email(),
  applicantPhone: z.string().trim().refine(isValidNigerianPhone, 'Valid Nigerian phone number required.'),
  preferredDate: z.string().trim().min(8),
  preferredTime: z.string().trim().min(2),
  enquiryId: z.number().int().positive().nullable().optional(),
});

apiRouter.post('/public/viewings', async (req, res) => {
  try {
    const parsed = publicViewingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid viewing request.' });
    }
    const data = parsed.data;
    const [prop] = await db.select().from(properties).where(eq(properties.id, data.propertyId)).limit(1);
    if (!prop) {
      return res.status(404).json({ error: 'Selected property was not found.' });
    }

    const reference = makeReference('VIW');
    const [created] = await db
      .insert(viewings)
      .values({
        reference,
        enquiryId: data.enquiryId ?? null,
        propertyId: data.propertyId,
        applicantName: data.applicantName,
        applicantEmail: data.applicantEmail,
        applicantPhone: data.applicantPhone,
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        status: 'Requested',
        isDemo: false,
      })
      .returning();

    await createNotification({
      targetRole: 'Property Manager',
      type: 'viewing_request',
      title: `Viewing Requested: ${reference}`,
      message: `${data.applicantName} requested to view ${prop.name} on ${data.preferredDate} at ${data.preferredTime}.`,
      entityType: 'viewing',
      entityId: created.id,
    });

    await logPropertyActivity({
      propertyId: prop.id,
      actorName: data.applicantName,
      activityType: 'Viewing',
      summary: `Public viewing ${reference} requested for ${data.preferredDate}`,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Public viewing error:', error);
    res.status(500).json({ error: 'Unable to schedule viewing.' });
  }
});

// ============================================================================
// 2. AUTHENTICATION & USER MANAGEMENT
// ============================================================================

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

apiRouter.post('/auth/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email and password are required.' });
    }
    const email = parsed.data.email.toLowerCase();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This account has been deactivated.' });
    }

    const token = signSessionToken({
      userId: user.id,
      uid: user.uid,
      email: user.email,
      role: user.role,
    });

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        isDemo: user.isDemo,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

const registerSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  fullName: z.string().trim().min(2),
  phone: z.string().trim().refine(isValidNigerianPhone, 'Valid Nigerian phone number required.'),
});

apiRouter.post('/auth/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const [created] = await db
      .insert(users)
      .values({
        uid: `local-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
        email,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        role: 'Tenant',
        passwordHash: hashPassword(parsed.data.password),
        isDemo: false,
      })
      .returning();

    const token = signSessionToken({
      userId: created.id,
      uid: created.uid,
      email: created.email,
      role: created.role,
    });

    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        email: created.email,
        fullName: created.fullName,
        phone: created.phone,
        role: created.role,
        isDemo: created.isDemo,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Could not register account.' });
  }
});

apiRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

apiRouter.get('/users', requireAuth, requireRole('Administrator'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        role: users.role,
        isDemo: users.isDemo,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.id));
    res.json(rows);
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

apiRouter.patch('/users/:id/role', requireAuth, requireRole('Administrator'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      role: z.enum(USER_ROLES),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid role assignment.' });
    }
    const [updated] = await db
      .update(users)
      .set({
        role: parsed.data.role,
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        isActive: users.isActive,
      });

    if (!updated) return res.status(404).json({ error: 'User not found.' });
    res.json(updated);
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ error: 'Failed to update user role.' });
  }
});

// ============================================================================
// 3. DASHBOARD & AUTOMATION
// ============================================================================

apiRouter.get('/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    await runScheduledAutomationChecks(false);
    const scope = await getUserEntityScope(user);

    const [
      allProps,
      allLandlords,
      allTenants,
      allTenancies,
      allMaint,
      allContractors,
      allQuotes,
      allExpenses,
      allEnquiries,
    ] = await Promise.all([
      db.select().from(properties),
      db.select().from(landlords),
      db.select().from(tenants),
      db.select().from(tenancies),
      db.select().from(maintenanceRequests),
      db.select().from(contractors),
      db.select().from(quotations),
      db.select().from(expenses),
      db.select().from(enquiries),
    ]);

    let scopedProps = allProps;
    let scopedTenancies = allTenancies;
    let scopedMaint = allMaint;
    let scopedQuotes = allQuotes;
    let scopedExpenses = allExpenses;

    if (user.role === 'Landlord') {
      scopedProps = allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId));
      const propIds = new Set(scopedProps.map((p) => p.id));
      scopedTenancies = allTenancies.filter((t) => propIds.has(t.propertyId));
      scopedMaint = allMaint.filter((m) => propIds.has(m.propertyId));
      const maintIds = new Set(scopedMaint.map((m) => m.id));
      scopedQuotes = allQuotes.filter((q) => maintIds.has(q.maintenanceRequestId));
      scopedExpenses = allExpenses.filter((e) => propIds.has(e.propertyId));
    } else if (user.role === 'Tenant') {
      scopedTenancies = allTenancies.filter((t) => scope.tenantIds.includes(t.tenantId));
      const propIds = new Set(scopedTenancies.map((t) => t.propertyId));
      scopedProps = allProps.filter((p) => propIds.has(p.id));
      scopedMaint = allMaint.filter((m) =>
        (m.tenantId && scope.tenantIds.includes(m.tenantId)) || m.reportedByUserId === user.id
      );
      scopedExpenses = [];
      scopedQuotes = [];
    } else if (user.role === 'Contractor') {
      const assignments = await db
        .select()
        .from(contractorAssignments)
        .where(inArray(contractorAssignments.contractorId, scope.contractorIds.length ? scope.contractorIds : [-1]));
      const assignedMaintIds = new Set(assignments.map((a) => a.maintenanceRequestId));
      scopedMaint = allMaint.filter((m) => assignedMaintIds.has(m.id));
      const propIds = new Set(scopedMaint.map((m) => m.propertyId));
      scopedProps = allProps.filter((p) => propIds.has(p.id));
      scopedQuotes = allQuotes.filter((q) => scope.contractorIds.includes(q.contractorId));
      scopedTenancies = [];
      scopedExpenses = [];
    }

    const todayStr = new Date().toISOString().slice(0, 10);

    // Grouping helpers
    const propertiesByLocation: Record<string, number> = {};
    for (const p of scopedProps) {
      const key = `${p.neighbourhood}, ${p.city}`;
      propertiesByLocation[key] = (propertiesByLocation[key] || 0) + 1;
    }

    const landlordMap = new Map(allLandlords.map((l) => [l.id, l.fullName]));
    const propertiesByLandlord: Record<string, number> = {};
    for (const p of scopedProps) {
      const name = (p.landlordId && landlordMap.get(p.landlordId)) || 'Unassigned';
      propertiesByLandlord[name] = (propertiesByLandlord[name] || 0) + 1;
    }

    const propMap = new Map(allProps.map((p) => [p.id, p.name]));
    const expensesByProperty: Record<string, number> = {};
    for (const e of scopedExpenses) {
      const pName = propMap.get(e.propertyId) || `Property #${e.propertyId}`;
      expensesByProperty[pName] = (expensesByProperty[pName] || 0) + e.actualAmount;
    }

    const ctrMap = new Map(allContractors.map((c) => [c.id, c.name]));
    const expensesByContractor: Record<string, number> = {};
    for (const e of scopedExpenses) {
      const cName = (e.contractorId && ctrMap.get(e.contractorId)) || 'Direct Purchase';
      expensesByContractor[cName] = (expensesByContractor[cName] || 0) + e.actualAmount;
    }

    res.json({
      propertyStats: {
        total: scopedProps.length,
        available: scopedProps.filter((p) => p.status === 'Available').length,
        occupied: scopedProps.filter((p) => p.status === 'Occupied').length,
        underMaintenance: scopedProps.filter((p) => p.status === 'Under Maintenance').length,
        underInspection: scopedProps.filter((p) => p.status === 'Under Inspection').length,
        byLocation: Object.entries(propertiesByLocation).map(([label, count]) => ({ label, count })),
        byLandlord: Object.entries(propertiesByLandlord).map(([label, count]) => ({ label, count })),
      },
      tenantStats: {
        totalTenants: user.role === 'Administrator' || user.role === 'Property Manager'
          ? allTenants.length
          : new Set(scopedTenancies.map((t) => t.tenantId)).size,
        activeTenancies: scopedTenancies.filter((t) => t.status === 'Active').length,
        expiringTenancies: scopedTenancies.filter((t) => t.status === 'Expiring Soon').length,
        expiredTenancies: scopedTenancies.filter((t) => t.status === 'Expired').length,
      },
      maintenanceStats: {
        total: scopedMaint.length,
        newRequests: scopedMaint.filter((m) => m.status === 'New').length,
        urgentRequests: scopedMaint.filter((m) => m.priority === 'Urgent' && m.status !== 'Closed').length,
        awaitingContractor: scopedMaint.filter((m) => m.status === 'Awaiting Contractor').length,
        awaitingApproval: scopedMaint.filter((m) => m.status === 'Awaiting Approval').length,
        inProgress: scopedMaint.filter((m) => m.status === 'Work in Progress').length,
        completed: scopedMaint.filter((m) => m.status === 'Completed' || m.status === 'Closed').length,
        overdue: scopedMaint.filter(
          (m) => m.dueDate && m.dueDate < todayStr && m.status !== 'Completed' && m.status !== 'Closed'
        ).length,
      },
      contractorStats: {
        registered: allContractors.length,
        available: allContractors.filter((c) => c.availability === 'Available').length,
        jobsCompleted: allContractors.reduce((acc, c) => acc + c.completedJobsCount, 0),
        missedAppointments: allContractors.reduce((acc, c) => acc + c.missedAppointmentsCount, 0),
        topPerformers: allContractors.map((c) => ({
          id: c.id,
          name: c.name,
          companyName: c.companyName,
          completedJobsCount: c.completedJobsCount,
          missedAppointmentsCount: c.missedAppointmentsCount,
          rating: c.rating,
          availability: c.availability,
        })),
      },
      financialStats: {
        totalMaintenanceExpenses: scopedExpenses.reduce((acc, e) => acc + e.actualAmount, 0),
        totalApprovedAmount: scopedExpenses.reduce((acc, e) => acc + e.approvedAmount, 0),
        pendingQuotationsCount: scopedQuotes.filter((q) => q.status === 'Pending Approval').length,
        pendingQuotationsValue: scopedQuotes
          .filter((q) => q.status === 'Pending Approval')
          .reduce((acc, q) => acc + q.quotedAmount, 0),
        annualRentRoll: scopedTenancies
          .filter((t) => t.status === 'Active' || t.status === 'Expiring Soon')
          .reduce((acc, t) => acc + t.agreedRent, 0),
        byProperty: Object.entries(expensesByProperty).map(([label, amount]) => ({ label, amount })),
        byContractor: Object.entries(expensesByContractor).map(([label, amount]) => ({ label, amount })),
      },
      enquiryCount: user.role === 'Administrator' || user.role === 'Property Manager' ? allEnquiries.length : 0,
    });
  } catch (error) {
    console.error('Dashboard aggregation error:', error);
    res.status(500).json({ error: 'Unable to load dashboard metrics.' });
  }
});

apiRouter.post('/automation/run', requireAuth, requireRole('Administrator', 'Property Manager'), async (_req, res) => {
  const result = await runScheduledAutomationChecks(true);
  res.json(result);
});

// ============================================================================
// 4. PROPERTIES & LANDLORDS
// ============================================================================

apiRouter.get('/properties', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const allProps = await db.select().from(properties).orderBy(desc(properties.id));
    const allLandlords = await db.select().from(landlords);
    const landlordMap = new Map(allLandlords.map((l) => [l.id, l]));

    const allTenancies = await db.select().from(tenancies);
    const allTenants = await db.select().from(tenants);
    const tenantMap = new Map(allTenants.map((t) => [t.id, t]));

    let visible = allProps;
    if (user.role === 'Landlord') {
      visible = allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId));
    } else if (user.role === 'Tenant') {
      const myPropIds = new Set(
        allTenancies.filter((t) => scope.tenantIds.includes(t.tenantId)).map((t) => t.propertyId)
      );
      visible = allProps.filter((p) => myPropIds.has(p.id));
    }

    const enriched = visible.map((p) => {
      const activeTenancy = allTenancies.find(
        (t) => t.propertyId === p.id && (t.status === 'Active' || t.status === 'Expiring Soon')
      );
      return {
        ...p,
        landlordName: p.landlordId ? landlordMap.get(p.landlordId)?.fullName || null : null,
        currentTenantName: activeTenancy ? tenantMap.get(activeTenancy.tenantId)?.fullName || null : null,
      };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Properties list error:', error);
    res.status(500).json({ error: 'Failed to load properties.' });
  }
});

const propertySchema = z.object({
  name: z.string().trim().min(3),
  description: z.string().trim().min(10),
  address: z.string().trim().min(4),
  neighbourhood: z.string().trim().min(2),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  category: z.enum(['Residential', 'Commercial']),
  propertyType: z.string().trim().min(2),
  bedrooms: z.number().int().min(0).max(50),
  bathrooms: z.number().int().min(0).max(50),
  features: z.array(z.string()).default([]),
  photos: z.array(z.string()).default([]),
  rentalPrice: z.number().int().positive(),
  rentalPeriod: z.enum(['Annual', 'Monthly']),
  agencyFeePercent: z.number().int().min(0).max(50).default(10),
  legalFeePercent: z.number().int().min(0).max(50).default(10),
  cautionDeposit: z.number().int().min(0).default(0),
  serviceCharge: z.number().int().min(0).default(0),
  landlordId: z.number().int().positive().nullable().optional(),
  status: z.enum(PROPERTY_STATUSES).default('Available'),
  isFeatured: z.boolean().default(false),
});

apiRouter.post('/properties', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const parsed = propertySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid property details.' });
    }
    const data = parsed.data;
    const reference = makeReference('PF');
    const photos = data.photos.length
      ? data.photos
      : ['/src/assets/images/prop_lekki_duplex_1796323277429.jpg'];

    const [created] = await db
      .insert(properties)
      .values({
        ...data,
        reference,
        photos,
        landlordId: data.landlordId ?? null,
        isDemo: false,
      })
      .returning();

    await logPropertyActivity({
      propertyId: created.id,
      actorUserId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      activityType: 'Property Created',
      summary: `Property ${reference} (${created.name}) added to portfolio.`,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create property error:', error);
    res.status(500).json({ error: 'Unable to create property.' });
  }
});

apiRouter.patch('/properties/:id', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = propertySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid property update.' });
    }
    const [updated] = await db
      .update(properties)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(properties.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Property not found.' });

    await logPropertyActivity({
      propertyId: updated.id,
      actorUserId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      activityType: 'Property Updated',
      summary: `Property ${updated.reference} updated (Status: ${updated.status}).`,
    });

    res.json(updated);
  } catch (error) {
    console.error('Update property error:', error);
    res.status(500).json({ error: 'Unable to update property.' });
  }
});

apiRouter.get('/properties/:id/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db
      .select()
      .from(propertyActivityHistory)
      .where(eq(propertyActivityHistory.propertyId, id))
      .orderBy(desc(propertyActivityHistory.createdAt));
    res.json(rows);
  } catch (error) {
    console.error('Property history error:', error);
    res.status(500).json({ error: 'Failed to load property activity history.' });
  }
});

apiRouter.get('/landlords', requireAuth, requireRole('Administrator', 'Property Manager', 'Landlord'), async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const all = await db.select().from(landlords).orderBy(desc(landlords.id));
    const allProps = await db.select().from(properties);

    const visible =
      user.role === 'Landlord'
        ? all.filter((l) => scope.landlordIds.includes(l.id))
        : all;

    res.json(
      visible.map((l) => ({
        ...l,
        properties: allProps.filter((p) => p.landlordId === l.id),
      }))
    );
  } catch (error) {
    console.error('Landlords fetch error:', error);
    res.status(500).json({ error: 'Failed to load landlords.' });
  }
});

const landlordSchema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().refine(isValidNigerianPhone, 'Valid Nigerian phone required.'),
  address: z.string().trim().min(4),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  managementAgreementRef: z.string().trim().optional(),
  managementFeePercent: z.number().int().min(1).max(30).default(10),
  agreementStartDate: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

apiRouter.post('/landlords', requireAuth, requireRole('Administrator', 'Property Manager'), async (req, res) => {
  try {
    const parsed = landlordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid landlord details.' });
    }
    const data = parsed.data;
    const [matchedUser] = await db.select().from(users).where(eq(users.email, data.email.toLowerCase())).limit(1);

    const [created] = await db
      .insert(landlords)
      .values({
        ...data,
        email: data.email.toLowerCase(),
        userId: matchedUser?.id ?? null,
        reference: makeReference('LND'),
        isDemo: false,
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('Create landlord error:', error);
    res.status(500).json({ error: 'Unable to create landlord.' });
  }
});

// ============================================================================
// 5. TENANTS & TENANCIES
// ============================================================================

apiRouter.get('/tenants', requireAuth, requireRole('Administrator', 'Property Manager', 'Landlord', 'Tenant'), async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const [allTenants, allTenancies, allProps] = await Promise.all([
      db.select().from(tenants).orderBy(desc(tenants.id)),
      db.select().from(tenancies),
      db.select().from(properties),
    ]);

    let visibleTenants = allTenants;
    if (user.role === 'Tenant') {
      visibleTenants = allTenants.filter((t) => scope.tenantIds.includes(t.id));
    } else if (user.role === 'Landlord') {
      const landlordPropIds = new Set(
        allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id)
      );
      const relevantTenantIds = new Set(
        allTenancies.filter((ten) => landlordPropIds.has(ten.propertyId)).map((ten) => ten.tenantId)
      );
      visibleTenants = allTenants.filter((t) => relevantTenantIds.has(t.id));
    }

    const propMap = new Map(allProps.map((p) => [p.id, p]));
    res.json(
      visibleTenants.map((t) => {
        const myTenancies = allTenancies
          .filter((ten) => ten.tenantId === t.id)
          .map((ten) => ({
            ...ten,
            propertyName: propMap.get(ten.propertyId)?.name || 'Property',
            propertyAddress: propMap.get(ten.propertyId)?.address || '',
          }));
        return { ...t, tenancies: myTenancies };
      })
    );
  } catch (error) {
    console.error('Tenants fetch error:', error);
    res.status(500).json({ error: 'Failed to load tenants.' });
  }
});

const tenantSchema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().refine(isValidNigerianPhone, 'Valid Nigerian phone required.'),
  emergencyContactName: z.string().trim().min(2),
  emergencyContactPhone: z.string().trim().refine(isValidNigerianPhone, 'Valid emergency phone required.'),
  employerOrBusiness: z.string().trim().optional(),
});

apiRouter.post('/tenants', requireAuth, requireRole('Administrator', 'Property Manager'), async (req, res) => {
  try {
    const parsed = tenantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid tenant details.' });
    }
    const data = parsed.data;
    const [matchedUser] = await db.select().from(users).where(eq(users.email, data.email.toLowerCase())).limit(1);

    const [created] = await db
      .insert(tenants)
      .values({
        ...data,
        email: data.email.toLowerCase(),
        userId: matchedUser?.id ?? null,
        reference: makeReference('TNT'),
        isDemo: false,
      })
      .returning();

    await createNotification({
      targetRole: 'Administrator',
      type: 'tenant_registered',
      title: `Tenant Registered: ${created.reference}`,
      message: `${created.fullName} has been registered on PropertyFlow.`,
      entityType: 'tenant',
      entityId: created.id,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create tenant error:', error);
    res.status(500).json({ error: 'Unable to register tenant.' });
  }
});

apiRouter.get('/tenancies', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const [allTenancies, allProps, allTenants] = await Promise.all([
      db.select().from(tenancies).orderBy(desc(tenancies.id)),
      db.select().from(properties),
      db.select().from(tenants),
    ]);

    let visible = allTenancies;
    if (user.role === 'Tenant') {
      visible = allTenancies.filter((t) => scope.tenantIds.includes(t.tenantId));
    } else if (user.role === 'Landlord') {
      const landlordPropIds = new Set(
        allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id)
      );
      visible = allTenancies.filter((t) => landlordPropIds.has(t.propertyId));
    } else if (user.role === 'Contractor') {
      visible = [];
    }

    const propMap = new Map(allProps.map((p) => [p.id, p]));
    const tenantMap = new Map(allTenants.map((t) => [t.id, t]));

    res.json(
      visible.map((ten) => ({
        ...ten,
        propertyName: propMap.get(ten.propertyId)?.name || 'Property',
        propertyRef: propMap.get(ten.propertyId)?.reference || '',
        tenantName: tenantMap.get(ten.tenantId)?.fullName || 'Tenant',
      }))
    );
  } catch (error) {
    console.error('Tenancies fetch error:', error);
    res.status(500).json({ error: 'Failed to load tenancies.' });
  }
});

const tenancySchema = z.object({
  propertyId: z.number().int().positive(),
  tenantId: z.number().int().positive(),
  startDate: z.string().trim().min(8),
  endDate: z.string().trim().min(8),
  agreedRent: z.number().int().positive(),
  rentalPeriod: z.enum(['Annual', 'Monthly']).default('Annual'),
  agencyFee: z.number().int().min(0).default(0),
  legalFee: z.number().int().min(0).default(0),
  cautionDeposit: z.number().int().min(0).default(0),
  serviceCharge: z.number().int().min(0).default(0),
  paymentStatus: z.string().trim().default('Paid'),
  status: z.enum(TENANCY_STATUSES).default('Active'),
  notes: z.string().trim().optional(),
});

apiRouter.post('/tenancies', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const parsed = tenancySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid tenancy details.' });
    }
    const data = parsed.data;
    const [prop] = await db.select().from(properties).where(eq(properties.id, data.propertyId)).limit(1);
    const [ten] = await db.select().from(tenants).where(eq(tenants.id, data.tenantId)).limit(1);
    if (!prop || !ten) {
      return res.status(404).json({ error: 'Property or tenant not found.' });
    }

    const reference = makeReference('TEN');
    const [created] = await db
      .insert(tenancies)
      .values({ ...data, reference, isDemo: false })
      .returning();

    if (data.status === 'Active') {
      await db
        .update(properties)
        .set({ status: 'Occupied', updatedAt: new Date() })
        .where(eq(properties.id, prop.id));
    }

    await logPropertyActivity({
      propertyId: prop.id,
      actorUserId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      activityType: 'Tenancy Created',
      summary: `Tenancy ${reference} assigned to ${ten.fullName} (${data.startDate} to ${data.endDate}).`,
    });

    if (ten.userId) {
      await createNotification({
        userId: ten.userId,
        type: 'tenancy_created',
        title: `New Tenancy Activated: ${reference}`,
        message: `Your tenancy for ${prop.name} is active until ${data.endDate}.`,
        entityType: 'tenancy',
        entityId: created.id,
      });
    }

    res.status(201).json(created);
  } catch (error) {
    console.error('Create tenancy error:', error);
    res.status(500).json({ error: 'Unable to create tenancy.' });
  }
});

apiRouter.patch('/tenancies/:id', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = tenancySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid tenancy update.' });
    }
    const [updated] = await db
      .update(tenancies)
      .set(parsed.data)
      .where(eq(tenancies.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Tenancy not found.' });

    if (parsed.data.status === 'Terminated' || parsed.data.status === 'Expired') {
      await db
        .update(properties)
        .set({ status: 'Available', updatedAt: new Date() })
        .where(eq(properties.id, updated.propertyId));
    }

    res.json(updated);
  } catch (error) {
    console.error('Update tenancy error:', error);
    res.status(500).json({ error: 'Unable to update tenancy.' });
  }
});

// ============================================================================
// 6. ENQUIRIES, VIEWINGS & INSPECTIONS
// ============================================================================

apiRouter.get('/enquiries', requireAuth, requireRole('Administrator', 'Property Manager'), async (_req, res) => {
  try {
    const rows = await db.select().from(enquiries).orderBy(desc(enquiries.id));
    res.json(rows);
  } catch (error) {
    console.error('Enquiries fetch error:', error);
    res.status(500).json({ error: 'Failed to load enquiries.' });
  }
});

apiRouter.patch('/enquiries/:id', requireAuth, requireRole('Administrator', 'Property Manager'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['New', 'Under Review', 'Viewing Scheduled', 'Converted', 'Closed']).optional(),
      staffNotes: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid enquiry update.' });

    const [updated] = await db
      .update(enquiries)
      .set(parsed.data)
      .where(eq(enquiries.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Enquiry not found.' });
    res.json(updated);
  } catch (error) {
    console.error('Enquiry update error:', error);
    res.status(500).json({ error: 'Failed to update enquiry.' });
  }
});

apiRouter.get('/viewings', requireAuth, requireRole('Administrator', 'Property Manager', 'Landlord'), async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const [allViewings, allProps] = await Promise.all([
      db.select().from(viewings).orderBy(desc(viewings.id)),
      db.select().from(properties),
    ]);
    const propMap = new Map(allProps.map((p) => [p.id, p]));

    let visible = allViewings;
    if (user.role === 'Landlord') {
      const myPropIds = new Set(
        allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id)
      );
      visible = allViewings.filter((v) => myPropIds.has(v.propertyId));
    }

    res.json(
      visible.map((v) => ({
        ...v,
        propertyName: propMap.get(v.propertyId)?.name || 'Property',
      }))
    );
  } catch (error) {
    console.error('Viewings fetch error:', error);
    res.status(500).json({ error: 'Failed to load viewings.' });
  }
});

apiRouter.post('/viewings', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const parsed = publicViewingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid viewing payload.' });
    }
    const data = parsed.data;
    const reference = makeReference('VIW');
    const [created] = await db
      .insert(viewings)
      .values({
        reference,
        enquiryId: data.enquiryId ?? null,
        propertyId: data.propertyId,
        applicantName: data.applicantName,
        applicantEmail: data.applicantEmail,
        applicantPhone: data.applicantPhone,
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        assignedStaffId: req.authUser!.id,
        status: 'Confirmed',
        isDemo: false,
      })
      .returning();

    if (data.enquiryId) {
      await db
        .update(enquiries)
        .set({ status: 'Viewing Scheduled' })
        .where(eq(enquiries.id, data.enquiryId));
    }

    await createNotification({
      targetRole: 'Property Manager',
      type: 'viewing_confirmed',
      title: `Viewing Scheduled: ${reference}`,
      message: `Viewing confirmed for ${data.applicantName} on ${data.preferredDate} at ${data.preferredTime}.`,
      entityType: 'viewing',
      entityId: created.id,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create viewing error:', error);
    res.status(500).json({ error: 'Unable to create viewing.' });
  }
});

apiRouter.patch('/viewings/:id', requireAuth, requireRole('Administrator', 'Property Manager'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(VIEWING_STATUSES).optional(),
      preferredDate: z.string().optional(),
      preferredTime: z.string().optional(),
      outcome: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid viewing update.' });

    const [updated] = await db
      .update(viewings)
      .set(parsed.data)
      .where(eq(viewings.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Viewing not found.' });

    await createNotification({
      targetRole: 'Administrator',
      type: 'viewing_updated',
      title: `Viewing ${updated.status}: ${updated.reference}`,
      message: `${updated.applicantName} viewing status changed to ${updated.status}.`,
      entityType: 'viewing',
      entityId: updated.id,
    });

    res.json(updated);
  } catch (error) {
    console.error('Update viewing error:', error);
    res.status(500).json({ error: 'Failed to update viewing.' });
  }
});

apiRouter.get('/inspections', requireAuth, requireRole('Administrator', 'Property Manager', 'Landlord'), async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const [allInspections, allProps] = await Promise.all([
      db.select().from(inspections).orderBy(desc(inspections.id)),
      db.select().from(properties),
    ]);
    const propMap = new Map(allProps.map((p) => [p.id, p]));

    let visible = allInspections;
    if (user.role === 'Landlord') {
      const myPropIds = new Set(
        allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id)
      );
      visible = allInspections.filter((i) => myPropIds.has(i.propertyId));
    }

    res.json(
      visible.map((i) => ({
        ...i,
        propertyName: propMap.get(i.propertyId)?.name || 'Property',
      }))
    );
  } catch (error) {
    console.error('Inspections fetch error:', error);
    res.status(500).json({ error: 'Failed to load inspections.' });
  }
});

const inspectionSchema = z.object({
  propertyId: z.number().int().positive(),
  inspectionDate: z.string().trim().min(8),
  findings: z.string().trim().min(5),
  recommendedActions: z.string().trim().optional(),
  conditionRating: z.enum(['Excellent', 'Good', 'Fair', 'Needs Attention']).default('Good'),
  generateMaintenance: z.boolean().default(false),
  maintenanceCategory: z.enum(MAINTENANCE_CATEGORIES).optional(),
  maintenancePriority: z.enum(MAINTENANCE_PRIORITIES).optional(),
});

apiRouter.post('/inspections', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const parsed = inspectionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid inspection details.' });
    }
    const data = parsed.data;
    const [prop] = await db.select().from(properties).where(eq(properties.id, data.propertyId)).limit(1);
    if (!prop) return res.status(404).json({ error: 'Property not found.' });

    let generatedMaintenanceId: number | null = null;
    if (data.generateMaintenance) {
      const maintRef = makeReference('MNT');
      const [createdMaint] = await db
        .insert(maintenanceRequests)
        .values({
          reference: maintRef,
          propertyId: prop.id,
          reportedByUserId: req.authUser!.id,
          title: `Inspection Follow-up: ${prop.name}`,
          description: `${data.findings}${data.recommendedActions ? ` Recommended: ${data.recommendedActions}` : ''}`,
          category: data.maintenanceCategory || 'General Repairs',
          priority: data.maintenancePriority || 'High',
          status: 'New',
          dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
          isDemo: false,
        })
        .returning();
      generatedMaintenanceId = createdMaint.id;

      await createNotification({
        targetRole: 'Property Manager',
        type: 'new_maintenance',
        title: `Maintenance Generated from Inspection: ${maintRef}`,
        message: `${prop.name} inspection generated a ${createdMaint.priority} priority work order.`,
        entityType: 'maintenance',
        entityId: createdMaint.id,
      });
    }

    const reference = makeReference('INS');
    const [created] = await db
      .insert(inspections)
      .values({
        reference,
        propertyId: prop.id,
        inspectionDate: data.inspectionDate,
        inspectorId: req.authUser!.id,
        inspectorName: req.authUser!.fullName,
        findings: data.findings,
        recommendedActions: data.recommendedActions || null,
        conditionRating: data.conditionRating,
        generatedMaintenanceId,
        isDemo: false,
      })
      .returning();

    await logPropertyActivity({
      propertyId: prop.id,
      actorUserId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      activityType: 'Inspection',
      summary: `Property inspection ${reference} recorded (${data.conditionRating}).`,
      details: data.findings,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create inspection error:', error);
    res.status(500).json({ error: 'Unable to record inspection.' });
  }
});

// ============================================================================
// 7. MAINTENANCE, CONTRACTORS & ASSIGNMENTS
// ============================================================================

apiRouter.get('/maintenance', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);

    const [allMaint, allProps, allTenants, allAssignments, allContractors, allQuotes] = await Promise.all([
      db.select().from(maintenanceRequests).orderBy(desc(maintenanceRequests.id)),
      db.select().from(properties),
      db.select().from(tenants),
      db.select().from(contractorAssignments),
      db.select().from(contractors),
      db.select().from(quotations),
    ]);

    let visible = allMaint;
    if (user.role === 'Tenant') {
      visible = allMaint.filter(
        (m) => (m.tenantId && scope.tenantIds.includes(m.tenantId)) || m.reportedByUserId === user.id
      );
    } else if (user.role === 'Landlord') {
      const myPropIds = new Set(
        allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id)
      );
      visible = allMaint.filter((m) => myPropIds.has(m.propertyId));
    } else if (user.role === 'Contractor') {
      const assignedIds = new Set(
        allAssignments
          .filter((a) => scope.contractorIds.includes(a.contractorId))
          .map((a) => a.maintenanceRequestId)
      );
      visible = allMaint.filter((m) => assignedIds.has(m.id));
    }

    const propMap = new Map(allProps.map((p) => [p.id, p]));
    const tenantMap = new Map(allTenants.map((t) => [t.id, t]));
    const ctrMap = new Map(allContractors.map((c) => [c.id, c]));

    res.json(
      visible.map((m) => {
        const assignment = allAssignments.find((a) => a.maintenanceRequestId === m.id && a.isActive);
        const quotes = allQuotes.filter((q) => q.maintenanceRequestId === m.id);
        return {
          ...m,
          propertyName: propMap.get(m.propertyId)?.name || 'Property',
          propertyLocation: `${propMap.get(m.propertyId)?.neighbourhood || ''}, ${propMap.get(m.propertyId)?.city || ''}`,
          tenantName: m.tenantId ? tenantMap.get(m.tenantId)?.fullName || null : null,
          assignment: assignment
            ? {
                ...assignment,
                contractorName: ctrMap.get(assignment.contractorId)?.name || 'Contractor',
                contractorCompany: ctrMap.get(assignment.contractorId)?.companyName || '',
                contractorPhone: ctrMap.get(assignment.contractorId)?.phone || '',
              }
            : null,
          quotations: quotes,
        };
      })
    );
  } catch (error) {
    console.error('Maintenance fetch error:', error);
    res.status(500).json({ error: 'Failed to load maintenance requests.' });
  }
});

const createMaintenanceSchema = z.object({
  propertyId: z.number().int().positive(),
  title: z.string().trim().min(4),
  description: z.string().trim().min(8),
  category: z.enum(MAINTENANCE_CATEGORIES),
  priority: z.enum(MAINTENANCE_PRIORITIES).default('Medium'),
  preferredAppointmentDate: z.string().trim().optional(),
  accessInstructions: z.string().trim().optional(),
  requiresApproval: z.boolean().default(false),
});

apiRouter.post('/maintenance', requireAuth, requireRole('Administrator', 'Property Manager', 'Tenant', 'Landlord'), async (req: AuthRequest, res) => {
  try {
    const parsed = createMaintenanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid maintenance request.' });
    }
    const data = parsed.data;
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);

    const [prop] = await db.select().from(properties).where(eq(properties.id, data.propertyId)).limit(1);
    if (!prop) return res.status(404).json({ error: 'Property not found.' });

    const reference = makeReference('MNT');
    const dueDays = data.priority === 'Urgent' ? 1 : data.priority === 'High' ? 3 : 7;
    const dueDate = new Date(Date.now() + dueDays * 86400000).toISOString().slice(0, 10);

    const [created] = await db
      .insert(maintenanceRequests)
      .values({
        reference,
        propertyId: prop.id,
        tenantId: scope.tenantIds[0] ?? null,
        reportedByUserId: user.id,
        title: data.title,
        description: data.description,
        category: data.category,
        priority: data.priority,
        status: 'New',
        preferredAppointmentDate: data.preferredAppointmentDate || null,
        accessInstructions: data.accessInstructions || null,
        requiresApproval: data.requiresApproval,
        dueDate,
        isDemo: false,
      })
      .returning();

    await createNotification({
      targetRole: 'Property Manager',
      type: data.priority === 'Urgent' ? 'urgent_maintenance' : 'new_maintenance',
      title: `${data.priority === 'Urgent' ? 'URGENT Maintenance' : 'New Maintenance'}: ${reference}`,
      message: `${data.title} reported at ${prop.name}.`,
      entityType: 'maintenance',
      entityId: created.id,
    });

    await logPropertyActivity({
      propertyId: prop.id,
      actorUserId: user.id,
      actorName: user.fullName,
      activityType: 'Maintenance',
      summary: `Maintenance request ${reference} submitted (${data.priority} · ${data.category}).`,
      details: data.title,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create maintenance error:', error);
    res.status(500).json({ error: 'Unable to submit maintenance request.' });
  }
});

apiRouter.patch('/maintenance/:id', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      priority: z.enum(MAINTENANCE_PRIORITIES).optional(),
      status: z.enum(MAINTENANCE_STATUSES).optional(),
      internalNotes: z.string().optional(),
      requiresApproval: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid maintenance update.' });

    const [existing] = await db.select().from(maintenanceRequests).where(eq(maintenanceRequests.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Maintenance request not found.' });

    // Enforce approval gate before work proceeds
    const targetRequiresApproval = parsed.data.requiresApproval ?? existing.requiresApproval;
    if (
      targetRequiresApproval &&
      (parsed.data.status === 'Work in Progress' || parsed.data.status === 'Completed')
    ) {
      const approvedQuotes = await db
        .select()
        .from(quotations)
        .where(and(eq(quotations.maintenanceRequestId, id), eq(quotations.status, 'Approved')));
      if (approvedQuotes.length === 0) {
        return res.status(409).json({
          error: 'Work requiring approval cannot proceed until a quotation is approved.',
        });
      }
    }

    const [updated] = await db
      .update(maintenanceRequests)
      .set({
        ...parsed.data,
        ...(parsed.data.status === 'Completed' ? { completedAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(maintenanceRequests.id, id))
      .returning();

    if (parsed.data.status === 'Completed') {
      await createNotification({
        targetRole: 'Administrator',
        type: 'maintenance_completed',
        title: `Maintenance Completed: ${updated.reference}`,
        message: `${updated.title} has been marked completed.`,
        entityType: 'maintenance',
        entityId: updated.id,
      });
    }

    await logPropertyActivity({
      propertyId: updated.propertyId,
      actorUserId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      activityType: 'Maintenance Update',
      summary: `${updated.reference} status updated to ${updated.status}.`,
    });

    res.json(updated);
  } catch (error) {
    console.error('Update maintenance error:', error);
    res.status(500).json({ error: 'Failed to update maintenance request.' });
  }
});

apiRouter.get('/contractors', requireAuth, async (req, res) => {
  try {
    const category = String(req.query.category || '').trim();
    const location = String(req.query.location || '').trim().toLowerCase();
    const availability = String(req.query.availability || '').trim();

    const rows = await db.select().from(contractors).orderBy(desc(contractors.rating), desc(contractors.id));
    const filtered = rows.filter((c) => {
      if (availability && c.availability !== availability) return false;
      if (category && !c.serviceCategories.includes(category)) return false;
      if (location && !c.serviceLocations.some((l) => l.toLowerCase().includes(location))) return false;
      return true;
    });
    res.json(filtered);
  } catch (error) {
    console.error('Contractors fetch error:', error);
    res.status(500).json({ error: 'Failed to load contractors.' });
  }
});

const contractorSchema = z.object({
  name: z.string().trim().min(2),
  companyName: z.string().trim().optional(),
  email: z.string().trim().email(),
  phone: z.string().trim().refine(isValidNigerianPhone, 'Valid Nigerian phone required.'),
  serviceCategories: z.array(z.string()).min(1),
  serviceLocations: z.array(z.string()).min(1),
  workingHours: z.string().trim().default('Mon-Sat 08:00 - 18:00'),
  availability: z.enum(['Available', 'Busy', 'On Leave']).default('Available'),
});

apiRouter.post('/contractors', requireAuth, requireRole('Administrator', 'Property Manager'), async (req, res) => {
  try {
    const parsed = contractorSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contractor data.' });
    }
    const data = parsed.data;
    const [matchedUser] = await db.select().from(users).where(eq(users.email, data.email.toLowerCase())).limit(1);

    const [created] = await db
      .insert(contractors)
      .values({
        ...data,
        email: data.email.toLowerCase(),
        userId: matchedUser?.id ?? null,
        reference: makeReference('CTR'),
        isDemo: false,
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('Create contractor error:', error);
    res.status(500).json({ error: 'Unable to add contractor.' });
  }
});

apiRouter.post('/maintenance/:id/assign', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const maintenanceRequestId = Number(req.params.id);
    const schema = z.object({
      contractorId: z.number().int().positive(),
      appointmentDate: z.string().trim().min(8),
      appointmentTime: z.string().trim().min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Contractor and appointment date/time are required.' });

    const [maint] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, maintenanceRequestId))
      .limit(1);
    const [ctr] = await db
      .select()
      .from(contractors)
      .where(eq(contractors.id, parsed.data.contractorId))
      .limit(1);

    if (!maint || !ctr) {
      return res.status(404).json({ error: 'Maintenance request or contractor not found.' });
    }

    // Deactivate prior active assignments for clean reassignment history
    await db
      .update(contractorAssignments)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(contractorAssignments.maintenanceRequestId, maintenanceRequestId));

    const [assignment] = await db
      .insert(contractorAssignments)
      .values({
        maintenanceRequestId,
        contractorId: ctr.id,
        assignedByUserId: req.authUser!.id,
        appointmentDate: parsed.data.appointmentDate,
        appointmentTime: parsed.data.appointmentTime,
        attendanceStatus: 'Scheduled',
        isActive: true,
      })
      .returning();

    await db
      .update(maintenanceRequests)
      .set({ status: 'Appointment Scheduled', updatedAt: new Date() })
      .where(eq(maintenanceRequests.id, maintenanceRequestId));

    if (ctr.userId) {
      await createNotification({
        userId: ctr.userId,
        type: 'contractor_assigned',
        title: `New Job Assigned: ${maint.reference}`,
        message: `${maint.title} scheduled for ${parsed.data.appointmentDate} at ${parsed.data.appointmentTime}.`,
        entityType: 'maintenance',
        entityId: maint.id,
      });
    }

    await logPropertyActivity({
      propertyId: maint.propertyId,
      actorUserId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      activityType: 'Contractor Assigned',
      summary: `Assigned ${ctr.name} to ${maint.reference} for ${parsed.data.appointmentDate}.`,
    });

    res.status(201).json(assignment);
  } catch (error) {
    console.error('Assign contractor error:', error);
    res.status(500).json({ error: 'Unable to assign contractor.' });
  }
});

apiRouter.patch('/assignments/:id', requireAuth, requireRole('Administrator', 'Property Manager', 'Contractor'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      attendanceStatus: z.enum(['Scheduled', 'Confirmed', 'On Site', 'Completed', 'Missed']).optional(),
      workProgress: z.string().optional(),
      partsRequired: z.string().optional(),
      recommendations: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid job update.' });

    const [assignment] = await db
      .select()
      .from(contractorAssignments)
      .where(eq(contractorAssignments.id, id))
      .limit(1);
    if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });

    if (req.authUser!.role === 'Contractor') {
      const scope = await getUserEntityScope(req.authUser!);
      if (!scope.contractorIds.includes(assignment.contractorId)) {
        return res.status(403).json({ error: 'You can only update your own assigned jobs.' });
      }
    }

    const [maint] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, assignment.maintenanceRequestId))
      .limit(1);

    if (
      maint &&
      maint.requiresApproval &&
      (parsed.data.attendanceStatus === 'On Site' || parsed.data.attendanceStatus === 'Completed')
    ) {
      const approvedQuotes = await db
        .select()
        .from(quotations)
        .where(and(eq(quotations.maintenanceRequestId, maint.id), eq(quotations.status, 'Approved')));
      if (approvedQuotes.length === 0) {
        return res.status(409).json({
          error: 'Work requiring approval cannot proceed until a quotation is approved.',
        });
      }
    }

    const [updated] = await db
      .update(contractorAssignments)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(contractorAssignments.id, id))
      .returning();

    if (maint && parsed.data.attendanceStatus === 'Confirmed') {
      await createNotification({
        targetRole: 'Property Manager',
        type: 'appointment_confirmed',
        title: `Appointment Confirmed: ${maint.reference}`,
        message: `Contractor confirmed attendance for ${assignment.appointmentDate || 'scheduled slot'}.`,
        entityType: 'maintenance',
        entityId: maint.id,
      });
    }

    if (maint && parsed.data.attendanceStatus === 'On Site') {
      await db
        .update(maintenanceRequests)
        .set({ status: 'Work in Progress', updatedAt: new Date() })
        .where(eq(maintenanceRequests.id, maint.id));
    }

    if (maint && parsed.data.attendanceStatus === 'Completed') {
      await db
        .update(maintenanceRequests)
        .set({ status: 'Completed', completedAt: new Date(), updatedAt: new Date() })
        .where(eq(maintenanceRequests.id, maint.id));

      const [ctr] = await db
        .select()
        .from(contractors)
        .where(eq(contractors.id, assignment.contractorId))
        .limit(1);
      if (ctr) {
        await db
          .update(contractors)
          .set({ completedJobsCount: ctr.completedJobsCount + 1 })
          .where(eq(contractors.id, ctr.id));
      }

      await createNotification({
        targetRole: 'Property Manager',
        type: 'maintenance_completed',
        title: `Job Completed: ${maint.reference}`,
        message: `Contractor completed work on ${maint.title}. Ready for expense recording.`,
        entityType: 'maintenance',
        entityId: maint.id,
      });

      await logPropertyActivity({
        propertyId: maint.propertyId,
        actorUserId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        activityType: 'Maintenance Completed',
        summary: `Contractor completed ${maint.reference}: ${parsed.data.workProgress || maint.title}`,
      });
    }

    if (maint && parsed.data.attendanceStatus === 'Missed') {
      const [ctr] = await db
        .select()
        .from(contractors)
        .where(eq(contractors.id, assignment.contractorId))
        .limit(1);
      if (ctr) {
        await db
          .update(contractors)
          .set({ missedAppointmentsCount: ctr.missedAppointmentsCount + 1 })
          .where(eq(contractors.id, ctr.id));
      }
    }

    res.json(updated);
  } catch (error) {
    console.error('Update assignment error:', error);
    res.status(500).json({ error: 'Unable to update job progress.' });
  }
});

// ============================================================================
// 8. QUOTATIONS, APPROVALS & EXPENSES
// ============================================================================

apiRouter.get('/quotations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const [allQuotes, allMaint, allProps, allContractors, allApprovals] = await Promise.all([
      db.select().from(quotations).orderBy(desc(quotations.id)),
      db.select().from(maintenanceRequests),
      db.select().from(properties),
      db.select().from(contractors),
      db.select().from(approvals),
    ]);

    const maintMap = new Map(allMaint.map((m) => [m.id, m]));
    const propMap = new Map(allProps.map((p) => [p.id, p]));
    const ctrMap = new Map(allContractors.map((c) => [c.id, c]));

    let visible = allQuotes;
    if (user.role === 'Contractor') {
      visible = allQuotes.filter((q) => scope.contractorIds.includes(q.contractorId));
    } else if (user.role === 'Landlord') {
      const myPropIds = new Set(
        allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id)
      );
      visible = allQuotes.filter((q) => {
        const m = maintMap.get(q.maintenanceRequestId);
        return m && myPropIds.has(m.propertyId);
      });
    } else if (user.role === 'Tenant') {
      visible = [];
    }

    res.json(
      visible.map((q) => {
        const m = maintMap.get(q.maintenanceRequestId);
        const p = m ? propMap.get(m.propertyId) : undefined;
        const c = ctrMap.get(q.contractorId);
        const approvalHistory = allApprovals.filter((a) => a.quotationId === q.id);
        return {
          ...q,
          maintenanceRef: m?.reference || '',
          maintenanceTitle: m?.title || '',
          propertyId: p?.id || null,
          propertyName: p?.name || '',
          contractorName: c?.name || '',
          contractorCompany: c?.companyName || '',
          approvals: approvalHistory,
        };
      })
    );
  } catch (error) {
    console.error('Quotations fetch error:', error);
    res.status(500).json({ error: 'Failed to load quotations.' });
  }
});

const quotationSchema = z.object({
  maintenanceRequestId: z.number().int().positive(),
  contractorId: z.number().int().positive().optional(),
  jobDescription: z.string().trim().min(5),
  quotedAmount: z.number().int().positive(),
  supportingDocuments: z.array(z.object({ name: z.string(), note: z.string().optional() })).default([]),
});

apiRouter.post('/quotations', requireAuth, requireRole('Administrator', 'Property Manager', 'Contractor'), async (req: AuthRequest, res) => {
  try {
    const parsed = quotationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quotation.' });
    }
    const data = parsed.data;
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);

    const contractorId = data.contractorId || scope.contractorIds[0];
    if (!contractorId) {
      return res.status(400).json({ error: 'Contractor ID is required.' });
    }

    const [maint] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, data.maintenanceRequestId))
      .limit(1);
    if (!maint) return res.status(404).json({ error: 'Maintenance request not found.' });

    const reference = makeReference('QUO');
    const [created] = await db
      .insert(quotations)
      .values({
        reference,
        maintenanceRequestId: maint.id,
        contractorId,
        submittedByUserId: user.id,
        jobDescription: data.jobDescription,
        quotedAmount: data.quotedAmount,
        submissionDate: new Date().toISOString().slice(0, 10),
        supportingDocuments: data.supportingDocuments,
        status: 'Pending Approval',
      })
      .returning();

    await db
      .update(maintenanceRequests)
      .set({ status: 'Awaiting Approval', requiresApproval: true, updatedAt: new Date() })
      .where(eq(maintenanceRequests.id, maint.id));

    await createNotification({
      targetRole: 'Property Manager',
      type: 'quotation_approval',
      title: `Quotation Awaiting Approval: ${reference}`,
      message: `₦${data.quotedAmount.toLocaleString('en-NG')} quoted for ${maint.reference}.`,
      entityType: 'quotation',
      entityId: created.id,
    });
    await createNotification({
      targetRole: 'Landlord',
      type: 'quotation_approval',
      title: `Approval Required: ${reference}`,
      message: `A ₦${data.quotedAmount.toLocaleString('en-NG')} quotation was submitted for ${maint.title}.`,
      entityType: 'quotation',
      entityId: created.id,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create quotation error:', error);
    res.status(500).json({ error: 'Unable to submit quotation.' });
  }
});

apiRouter.post('/quotations/:id/decide', requireAuth, requireRole('Administrator', 'Property Manager', 'Landlord'), async (req: AuthRequest, res) => {
  try {
    const quotationId = Number(req.params.id);
    const schema = z.object({
      decision: z.enum(['Approved', 'Rejected', 'More Information Required']),
      comments: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid decision is required.' });

    const [quote] = await db.select().from(quotations).where(eq(quotations.id, quotationId)).limit(1);
    if (!quote) return res.status(404).json({ error: 'Quotation not found.' });

    const [maint] = await db
      .select()
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.id, quote.maintenanceRequestId))
      .limit(1);

    if (req.authUser!.role === 'Landlord' && maint) {
      const scope = await getUserEntityScope(req.authUser!);
      const [prop] = await db.select().from(properties).where(eq(properties.id, maint.propertyId)).limit(1);
      if (!prop || !prop.landlordId || !scope.landlordIds.includes(prop.landlordId)) {
        return res.status(403).json({ error: 'You may only decide quotations for your own properties.' });
      }
    }

    const [approval] = await db
      .insert(approvals)
      .values({
        quotationId,
        maintenanceRequestId: quote.maintenanceRequestId,
        decidedByUserId: req.authUser!.id,
        decision: parsed.data.decision,
        comments: parsed.data.comments || null,
      })
      .returning();

    await db
      .update(quotations)
      .set({ status: parsed.data.decision })
      .where(eq(quotations.id, quotationId));

    if (maint) {
      const nextStatus =
        parsed.data.decision === 'Approved'
          ? 'Work in Progress'
          : parsed.data.decision === 'Rejected'
          ? 'Under Review'
          : 'Awaiting Approval';
      await db
        .update(maintenanceRequests)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(eq(maintenanceRequests.id, maint.id));

      await logPropertyActivity({
        propertyId: maint.propertyId,
        actorUserId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        activityType: 'Quotation Decision',
        summary: `Quotation ${quote.reference} (${parsed.data.decision}) for ${maint.reference}.`,
        details: parsed.data.comments,
      });
    }

    await createNotification({
      targetRole: 'Contractor',
      type: 'quotation_decided',
      title: `Quotation ${parsed.data.decision}: ${quote.reference}`,
      message: `${req.authUser!.fullName} marked ${quote.reference} as ${parsed.data.decision}.`,
      entityType: 'quotation',
      entityId: quote.id,
    });

    res.json({ approval, decision: parsed.data.decision });
  } catch (error) {
    console.error('Decide quotation error:', error);
    res.status(500).json({ error: 'Unable to record decision.' });
  }
});

apiRouter.get('/expenses', requireAuth, requireRole('Administrator', 'Property Manager', 'Landlord'), async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);
    const [allExpenses, allProps, allContractors, allMaint] = await Promise.all([
      db.select().from(expenses).orderBy(desc(expenses.id)),
      db.select().from(properties),
      db.select().from(contractors),
      db.select().from(maintenanceRequests),
    ]);

    let visible = allExpenses;
    if (user.role === 'Landlord') {
      const myPropIds = new Set(
        allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id)
      );
      visible = allExpenses.filter((e) => myPropIds.has(e.propertyId));
    }

    const propMap = new Map(allProps.map((p) => [p.id, p]));
    const ctrMap = new Map(allContractors.map((c) => [c.id, c]));
    const maintMap = new Map(allMaint.map((m) => [m.id, m]));

    res.json(
      visible.map((e) => ({
        ...e,
        propertyName: propMap.get(e.propertyId)?.name || 'Property',
        contractorName: e.contractorId ? ctrMap.get(e.contractorId)?.name || null : null,
        maintenanceRef: e.maintenanceRequestId ? maintMap.get(e.maintenanceRequestId)?.reference || null : null,
      }))
    );
  } catch (error) {
    console.error('Expenses fetch error:', error);
    res.status(500).json({ error: 'Failed to load expenses.' });
  }
});

const expenseSchema = z.object({
  propertyId: z.number().int().positive(),
  maintenanceRequestId: z.number().int().positive().nullable().optional(),
  quotationId: z.number().int().positive().nullable().optional(),
  contractorId: z.number().int().positive().nullable().optional(),
  category: z.string().trim().min(2),
  description: z.string().trim().min(4),
  approvedAmount: z.number().int().min(0).default(0),
  actualAmount: z.number().int().positive(),
  expenseDate: z.string().trim().min(8),
});

apiRouter.post('/expenses', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid expense data.' });
    }
    const data = parsed.data;
    const reference = makeReference('EXP');
    const [created] = await db
      .insert(expenses)
      .values({
        reference,
        propertyId: data.propertyId,
        maintenanceRequestId: data.maintenanceRequestId ?? null,
        quotationId: data.quotationId ?? null,
        contractorId: data.contractorId ?? null,
        category: data.category,
        description: data.description,
        approvedAmount: data.approvedAmount,
        actualAmount: data.actualAmount,
        expenseDate: data.expenseDate,
        recordedByUserId: req.authUser!.id,
        isDemo: false,
      })
      .returning();

    await logPropertyActivity({
      propertyId: data.propertyId,
      actorUserId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      activityType: 'Expense Recorded',
      summary: `Expense ${reference} (₦${data.actualAmount.toLocaleString('en-NG')}) recorded for ${data.category}.`,
      details: data.description,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create expense error:', error);
    res.status(500).json({ error: 'Unable to record expense.' });
  }
});

// ============================================================================
// 9. SUPPORT TICKETS & COMMUNICATIONS
// ============================================================================

apiRouter.get('/support', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const [allTickets, allProps, allUsers] = await Promise.all([
      db.select().from(supportTickets).orderBy(desc(supportTickets.id)),
      db.select().from(properties),
      db.select({ id: users.id, fullName: users.fullName, role: users.role }).from(users),
    ]);

    const visible =
      user.role === 'Administrator' || user.role === 'Property Manager'
        ? allTickets
        : allTickets.filter((t) => t.submittedByUserId === user.id);

    const propMap = new Map(allProps.map((p) => [p.id, p.name]));
    const userMap = new Map(allUsers.map((u) => [u.id, u.fullName]));

    res.json(
      visible.map((t) => ({
        ...t,
        propertyName: t.propertyId ? propMap.get(t.propertyId) || null : null,
        submittedByName: userMap.get(t.submittedByUserId) || 'User',
      }))
    );
  } catch (error) {
    console.error('Support tickets fetch error:', error);
    res.status(500).json({ error: 'Failed to load support tickets.' });
  }
});

const supportSchema = z.object({
  propertyId: z.number().int().positive().nullable().optional(),
  category: z.enum(SUPPORT_CATEGORIES),
  subject: z.string().trim().min(3),
  description: z.string().trim().min(8),
  priority: z.enum(MAINTENANCE_PRIORITIES).default('Medium'),
});

apiRouter.post('/support', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = supportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid support request.' });
    }
    const data = parsed.data;
    const reference = makeReference('SUP');
    const [created] = await db
      .insert(supportTickets)
      .values({
        reference,
        submittedByUserId: req.authUser!.id,
        propertyId: data.propertyId ?? null,
        category: data.category,
        subject: data.subject,
        description: data.description,
        priority: data.priority,
        status: 'New',
        isDemo: false,
      })
      .returning();

    await createNotification({
      targetRole: 'Property Manager',
      type: data.category === 'Complaint' ? 'new_complaint' : 'new_support',
      title: `${data.category === 'Complaint' ? 'New Complaint' : 'Support Ticket'}: ${reference}`,
      message: `${req.authUser!.fullName}: ${data.subject}`,
      entityType: 'support',
      entityId: created.id,
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create support ticket error:', error);
    res.status(500).json({ error: 'Unable to submit support ticket.' });
  }
});

apiRouter.patch('/support/:id', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(SUPPORT_STATUSES).optional(),
      response: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid ticket update.' });

    const [updated] = await db
      .update(supportTickets)
      .set({
        ...parsed.data,
        assignedStaffId: req.authUser!.id,
        updatedAt: new Date(),
      })
      .where(eq(supportTickets.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Ticket not found.' });

    if (parsed.data.response) {
      await db.insert(communications).values({
        userId: updated.submittedByUserId,
        propertyId: updated.propertyId,
        supportTicketId: updated.id,
        channel: 'In-App',
        direction: 'Outbound',
        subject: `Re: ${updated.subject} (${updated.reference})`,
        message: parsed.data.response,
        senderName: req.authUser!.fullName,
      });

      await createNotification({
        userId: updated.submittedByUserId,
        type: 'support_response',
        title: `Update on ${updated.reference}`,
        message: `${req.authUser!.fullName} responded to "${updated.subject}".`,
        entityType: 'support',
        entityId: updated.id,
      });
    }

    res.json(updated);
  } catch (error) {
    console.error('Update support ticket error:', error);
    res.status(500).json({ error: 'Unable to update support ticket.' });
  }
});

apiRouter.get('/communications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const rows =
      user.role === 'Administrator' || user.role === 'Property Manager'
        ? await db.select().from(communications).orderBy(desc(communications.createdAt))
        : await db
            .select()
            .from(communications)
            .where(eq(communications.userId, user.id))
            .orderBy(desc(communications.createdAt));
    res.json(rows);
  } catch (error) {
    console.error('Communications error:', error);
    res.status(500).json({ error: 'Failed to load communication history.' });
  }
});

apiRouter.post('/communications', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      userId: z.number().int().positive().nullable().optional(),
      landlordId: z.number().int().positive().nullable().optional(),
      propertyId: z.number().int().positive().nullable().optional(),
      channel: z.enum(['In-App', 'Email', 'Phone', 'WhatsApp Log']).default('In-App'),
      subject: z.string().trim().min(2),
      message: z.string().trim().min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Subject and message are required.' });

    const [created] = await db
      .insert(communications)
      .values({
        userId: parsed.data.userId ?? null,
        landlordId: parsed.data.landlordId ?? null,
        propertyId: parsed.data.propertyId ?? null,
        channel: parsed.data.channel,
        direction: 'Outbound',
        subject: parsed.data.subject,
        message: parsed.data.message,
        senderName: req.authUser!.fullName,
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('Log communication error:', error);
    res.status(500).json({ error: 'Unable to log communication.' });
  }
});

// ============================================================================
// 10. NOTIFICATIONS
// ============================================================================

apiRouter.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const rows = await db
      .select()
      .from(notifications)
      .where(or(eq(notifications.userId, user.id), eq(notifications.targetRole, user.role)))
      .orderBy(desc(notifications.createdAt))
      .limit(40);
    res.json(rows);
  } catch (error) {
    console.error('Notifications error:', error);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

apiRouter.patch('/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id))
      .returning();
    res.json(updated || { ok: true });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

apiRouter.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(or(eq(notifications.userId, user.id), eq(notifications.targetRole, user.role)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

// ============================================================================
// 11. MARKET RESEARCH (SEPARATE FROM VERIFIED INVENTORY)
// ============================================================================

apiRouter.get('/market-research', requireAuth, requireRole('Administrator', 'Property Manager'), async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(marketResearchListings)
      .orderBy(desc(marketResearchListings.id));

    const byCity: Record<string, { count: number; total: number; min: number; max: number }> = {};
    const byType: Record<string, { count: number; total: number }> = {};
    const featureCounts: Record<string, number> = {};

    for (const r of rows) {
      if (!byCity[r.city]) {
        byCity[r.city] = { count: 0, total: 0, min: r.advertisedPrice, max: r.advertisedPrice };
      }
      byCity[r.city].count += 1;
      byCity[r.city].total += r.advertisedPrice;
      byCity[r.city].min = Math.min(byCity[r.city].min, r.advertisedPrice);
      byCity[r.city].max = Math.max(byCity[r.city].max, r.advertisedPrice);

      if (!byType[r.propertyType]) {
        byType[r.propertyType] = { count: 0, total: 0 };
      }
      byType[r.propertyType].count += 1;
      byType[r.propertyType].total += r.advertisedPrice;

      for (const f of r.features) {
        featureCounts[f] = (featureCounts[f] || 0) + 1;
      }
    }

    res.json({
      listings: rows,
      analytics: {
        totalCollected: rows.length,
        pendingReview: rows.filter((r) => r.reviewStatus === 'Pending Review').length,
        cityBreakdown: Object.entries(byCity).map(([city, s]) => ({
          city,
          count: s.count,
          averagePrice: Math.round(s.total / s.count),
          minPrice: s.min,
          maxPrice: s.max,
        })),
        typeBreakdown: Object.entries(byType).map(([propertyType, s]) => ({
          propertyType,
          count: s.count,
          averagePrice: Math.round(s.total / s.count),
        })),
        topFeatures: Object.entries(featureCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([feature, count]) => ({ feature, count })),
      },
    });
  } catch (error) {
    console.error('Market research error:', error);
    res.status(500).json({ error: 'Failed to load market research data.' });
  }
});

apiRouter.post('/market-research/import-csv', requireAuth, requireRole('Administrator', 'Property Manager'), async (req, res) => {
  try {
    const schema = z.object({
      csvText: z.string().min(10, 'CSV content is required.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message });

    const lines = parsed.data.csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return res.status(400).json({ error: 'CSV must include a header row and at least one listing row.' });
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    let inserted = 0;
    let duplicatesSkipped = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      const get = (name: string) => {
        const idx = headers.indexOf(name);
        return idx >= 0 ? cols[idx] || '' : '';
      };
      const title = get('title');
      const location = get('location') || get('neighbourhood') || 'Lagos';
      const city = get('city') || 'Lagos';
      const state = get('state') || 'Lagos';
      const propertyType = get('propertytype') || get('property_type') || 'Apartment / Flat';
      const bedrooms = Number(get('bedrooms') || 0) || 0;
      const advertisedPrice = Number((get('price') || get('advertised_price') || '0').replace(/[^\d]/g, ''));
      const sourceUrl = get('source_url') || get('url') || '';

      if (!title || !advertisedPrice) continue;
      const fingerprint = `${location.toLowerCase()}-${propertyType.toLowerCase()}-${bedrooms}-${advertisedPrice}-${title.toLowerCase().slice(0, 24)}`;

      const existing = await db
        .select({ id: marketResearchListings.id })
        .from(marketResearchListings)
        .where(eq(marketResearchListings.fingerprint, fingerprint))
        .limit(1);

      if (existing.length > 0) {
        duplicatesSkipped++;
        continue;
      }

      await db.insert(marketResearchListings).values({
        reference: makeReference('MKT'),
        title,
        location,
        city,
        state,
        propertyType,
        bedrooms,
        advertisedPrice,
        rentalPeriod: get('period') === 'Monthly' ? 'Monthly' : 'Annual',
        features: (get('features') || '').split('|').map((s) => s.trim()).filter(Boolean),
        description: get('description') || 'Imported via CSV benchmark.',
        sourceUrl: sourceUrl || null,
        sourceDomain: sourceUrl ? (() => { try { return new URL(sourceUrl).hostname; } catch { return 'csv-import'; } })() : 'csv-import',
        fingerprint,
        collectedDate: new Date().toISOString().slice(0, 10),
        reviewStatus: 'Pending Review',
        isDemo: false,
      });
      inserted++;
    }

    res.json({ inserted, duplicatesSkipped });
  } catch (error) {
    console.error('CSV market import error:', error);
    res.status(500).json({ error: 'Unable to process CSV market listings.' });
  }
});

apiRouter.post('/market-research/collect', requireAuth, requireRole('Administrator', 'Property Manager'), async (req, res) => {
  try {
    const schema = z.object({
      url: z.string().trim().url(),
      city: z.string().trim().default('Lagos'),
      state: z.string().trim().default('Lagos'),
      location: z.string().trim().default('Victoria Island'),
      propertyType: z.string().trim().default('Apartment / Flat'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid public URL is required.' });

    const safeUrl = await validatePublicUrl(parsed.data.url);
    const allowed = await isRobotsAllowed(safeUrl);
    if (!allowed) {
      return res.status(403).json({
        error: 'Target site robots.txt disallows automated collection. Please use CSV import instead.',
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      redirect: 'manual',
      headers: { 'User-Agent': 'PropertyFlowResearchBot/1.0 (+public-market-research)' },
    });
    clearTimeout(timer);

    if (resp.status === 401 || resp.status === 403) {
      return res.status(422).json({
        error: 'Page requires authentication or restricts automated access. Use CSV import instead.',
      });
    }
    if (!resp.ok) {
      return res.status(422).json({ error: `Target returned HTTP ${resp.status}.` });
    }

    const html = (await resp.text()).slice(0, 200000);
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const rawTitle = titleMatch ? titleMatch[1].trim() : `${parsed.data.propertyType} in ${parsed.data.location}`;
    const priceMatch = html.match(/(?:₦|NGN)\s*([\d,]{5,})/i);
    const extractedPrice = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : 12000000;

    const fingerprint = `${safeUrl.hostname}-${rawTitle.toLowerCase().slice(0, 40)}-${extractedPrice}`;
    const existing = await db
      .select({ id: marketResearchListings.id })
      .from(marketResearchListings)
      .where(eq(marketResearchListings.fingerprint, fingerprint))
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({ error: 'Duplicate listing already recorded in market research.' });
    }

    const [created] = await db
      .insert(marketResearchListings)
      .values({
        reference: makeReference('MKT'),
        title: rawTitle.slice(0, 140),
        location: parsed.data.location,
        city: parsed.data.city,
        state: parsed.data.state,
        propertyType: parsed.data.propertyType,
        bedrooms: 3,
        advertisedPrice: extractedPrice,
        rentalPeriod: 'Annual',
        features: ['Publicly Listed'],
        description: `Collected from public listing page at ${safeUrl.hostname}.`,
        sourceUrl: safeUrl.toString(),
        sourceDomain: safeUrl.hostname,
        fingerprint,
        collectedDate: new Date().toISOString().slice(0, 10),
        reviewStatus: 'Pending Review',
        isDemo: false,
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to collect listing.';
    res.status(400).json({ error: message });
  }
});

apiRouter.patch('/market-research/:id', requireAuth, requireRole('Administrator', 'Property Manager'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      reviewStatus: z.enum(['Pending Review', 'Reviewed', 'Archived']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid review status.' });

    const [updated] = await db
      .update(marketResearchListings)
      .set({
        reviewStatus: parsed.data.reviewStatus,
        reviewedByUserId: req.authUser!.id,
      })
      .where(eq(marketResearchListings.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Listing not found.' });
    res.json(updated);
  } catch (error) {
    console.error('Review market listing error:', error);
    res.status(500).json({ error: 'Failed to update review status.' });
  }
});

// ============================================================================
// 12. EXPORTABLE REPORTS (CSV)
// ============================================================================

function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}

apiRouter.get('/reports/export', requireAuth, requireRole('Administrator', 'Property Manager', 'Landlord'), async (req: AuthRequest, res) => {
  try {
    const type = String(req.query.type || 'properties');
    const user = req.authUser!;
    const scope = await getUserEntityScope(user);

    const [allProps, allTenancies, allTenants, allMaint, allContractors, allExpenses, allEnquiries] =
      await Promise.all([
        db.select().from(properties),
        db.select().from(tenancies),
        db.select().from(tenants),
        db.select().from(maintenanceRequests),
        db.select().from(contractors),
        db.select().from(expenses),
        db.select().from(enquiries),
      ]);

    const myPropIds =
      user.role === 'Landlord'
        ? new Set(allProps.filter((p) => p.landlordId && scope.landlordIds.includes(p.landlordId)).map((p) => p.id))
        : new Set(allProps.map((p) => p.id));

    const propMap = new Map(allProps.map((p) => [p.id, p]));
    const tenantMap = new Map(allTenants.map((t) => [t.id, t]));
    const ctrMap = new Map(allContractors.map((c) => [c.id, c]));

    let csv = '';
    if (type === 'properties' || type === 'occupancy') {
      const list = allProps.filter((p) => myPropIds.has(p.id));
      csv = toCsv(
        ['Reference', 'Name', 'Neighbourhood', 'City', 'State', 'Type', 'Rent (NGN)', 'Period', 'Status'],
        list.map((p) => [p.reference, p.name, p.neighbourhood, p.city, p.state, p.propertyType, p.rentalPrice, p.rentalPeriod, p.status])
      );
    } else if (type === 'tenancy_expiry') {
      const list = allTenancies.filter((t) => myPropIds.has(t.propertyId));
      csv = toCsv(
        ['Reference', 'Property', 'Tenant', 'Start Date', 'End Date', 'Agreed Rent (NGN)', 'Status'],
        list.map((t) => [
          t.reference,
          propMap.get(t.propertyId)?.name,
          tenantMap.get(t.tenantId)?.fullName,
          t.startDate,
          t.endDate,
          t.agreedRent,
          t.status,
        ])
      );
    } else if (type === 'maintenance') {
      const list = allMaint.filter((m) => myPropIds.has(m.propertyId));
      csv = toCsv(
        ['Reference', 'Property', 'Title', 'Category', 'Priority', 'Status', 'Due Date'],
        list.map((m) => [m.reference, propMap.get(m.propertyId)?.name, m.title, m.category, m.priority, m.status, m.dueDate])
      );
    } else if (type === 'contractors') {
      csv = toCsv(
        ['Reference', 'Name', 'Company', 'Phone', 'Availability', 'Completed Jobs', 'Missed Appointments', 'Rating'],
        allContractors.map((c) => [c.reference, c.name, c.companyName, c.phone, c.availability, c.completedJobsCount, c.missedAppointmentsCount, c.rating])
      );
    } else if (type === 'expenses') {
      const list = allExpenses.filter((e) => myPropIds.has(e.propertyId));
      csv = toCsv(
        ['Reference', 'Property', 'Contractor', 'Category', 'Approved (NGN)', 'Actual (NGN)', 'Date', 'Description'],
        list.map((e) => [
          e.reference,
          propMap.get(e.propertyId)?.name,
          e.contractorId ? ctrMap.get(e.contractorId)?.name : 'Direct',
          e.category,
          e.approvedAmount,
          e.actualAmount,
          e.expenseDate,
          e.description,
        ])
      );
    } else if (type === 'enquiries') {
      csv = toCsv(
        ['Reference', 'Source', 'Full Name', 'Email', 'Phone', 'Preferred Location', 'Budget (NGN)', 'Status'],
        allEnquiries.map((e) => [e.reference, e.source, e.fullName, e.email, e.phone, e.preferredLocation, e.budget, e.status])
      );
    } else {
      return res.status(400).json({ error: 'Unknown report type.' });
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="propertyflow-${type}-report.csv"`);
    res.send(csv);
  } catch (error) {
    console.error('Report export error:', error);
    res.status(500).json({ error: 'Unable to generate CSV report.' });
  }
});

// Helper used by TypeScript compiler sanity
export type { UserRole };
