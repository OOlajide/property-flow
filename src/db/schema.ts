import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export interface PropertyDocument {
  name: string;
  type: string;
  url?: string;
}

export interface QuotationDocument {
  name: string;
  note?: string;
}

// 1. Users
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  phone: text('phone'),
  role: text('role').notNull().default('Tenant'), // Administrator | Property Manager | Landlord | Tenant | Contractor
  passwordHash: text('password_hash'),
  isDemo: boolean('is_demo').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Landlords
export const landlords = pgTable('landlords', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  reference: text('reference').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  managementAgreementRef: text('management_agreement_ref'),
  managementFeePercent: integer('management_fee_percent').notNull().default(10),
  agreementStartDate: text('agreement_start_date'),
  notes: text('notes'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 3. Properties
export const properties = pgTable('properties', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  address: text('address').notNull(),
  neighbourhood: text('neighbourhood').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  category: text('category').notNull().default('Residential'), // Residential | Commercial
  propertyType: text('property_type').notNull(),
  bedrooms: integer('bedrooms').notNull().default(0),
  bathrooms: integer('bathrooms').notNull().default(0),
  features: jsonb('features').$type<string[]>().notNull().default([]),
  photos: jsonb('photos').$type<string[]>().notNull().default([]),
  documents: jsonb('documents').$type<PropertyDocument[]>().notNull().default([]),
  rentalPrice: integer('rental_price').notNull(),
  rentalPeriod: text('rental_period').notNull().default('Annual'), // Annual | Monthly
  agencyFeePercent: integer('agency_fee_percent').notNull().default(10),
  legalFeePercent: integer('legal_fee_percent').notNull().default(10),
  cautionDeposit: integer('caution_deposit').notNull().default(0),
  serviceCharge: integer('service_charge').notNull().default(0),
  landlordId: integer('landlord_id').references(() => landlords.id, { onDelete: 'set null' }),
  status: text('status').notNull().default('Available'), // Available | Occupied | Under Maintenance | Under Inspection | Unavailable
  isFeatured: boolean('is_featured').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. Tenants
export const tenants = pgTable('tenants', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  reference: text('reference').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  emergencyContactName: text('emergency_contact_name').notNull(),
  emergencyContactPhone: text('emergency_contact_phone').notNull(),
  employerOrBusiness: text('employer_or_business'),
  documents: jsonb('documents').$type<PropertyDocument[]>().notNull().default([]),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. Tenancies
export const tenancies = pgTable('tenancies', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'cascade' }).notNull(),
  tenantId: integer('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }).notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  agreedRent: integer('agreed_rent').notNull(),
  rentalPeriod: text('rental_period').notNull().default('Annual'),
  agencyFee: integer('agency_fee').notNull().default(0),
  legalFee: integer('legal_fee').notNull().default(0),
  cautionDeposit: integer('caution_deposit').notNull().default(0),
  serviceCharge: integer('service_charge').notNull().default(0),
  paymentStatus: text('payment_status').notNull().default('Paid'),
  status: text('status').notNull().default('Active'), // Pending | Active | Notice Given | Expiring Soon | Expired | Terminated
  notes: text('notes'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 6. Enquiries
export const enquiries = pgTable('enquiries', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  source: text('source').notNull().default('Property Enquiry'), // Property Enquiry | Landlord Service | Contact Form
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'set null' }),
  propertyOfInterest: text('property_of_interest'),
  preferredLocation: text('preferred_location'),
  budget: integer('budget'),
  preferredViewingDate: text('preferred_viewing_date'),
  requirements: text('requirements'),
  status: text('status').notNull().default('New'), // New | Under Review | Viewing Scheduled | Converted | Closed
  assignedToUserId: integer('assigned_to_user_id').references(() => users.id, { onDelete: 'set null' }),
  staffNotes: text('staff_notes'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. Viewings
export const viewings = pgTable('viewings', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  enquiryId: integer('enquiry_id').references(() => enquiries.id, { onDelete: 'set null' }),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'cascade' }).notNull(),
  applicantName: text('applicant_name').notNull(),
  applicantEmail: text('applicant_email').notNull(),
  applicantPhone: text('applicant_phone').notNull(),
  preferredDate: text('preferred_date').notNull(),
  preferredTime: text('preferred_time').notNull(),
  assignedStaffId: integer('assigned_staff_id').references(() => users.id, { onDelete: 'set null' }),
  status: text('status').notNull().default('Requested'), // Requested | Confirmed | Rescheduled | Completed | Cancelled
  outcome: text('outcome'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 8. Inspections
export const inspections = pgTable('inspections', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'cascade' }).notNull(),
  inspectionDate: text('inspection_date').notNull(),
  inspectorId: integer('inspector_id').references(() => users.id, { onDelete: 'set null' }),
  inspectorName: text('inspector_name').notNull(),
  findings: text('findings').notNull(),
  recommendedActions: text('recommended_actions'),
  photos: jsonb('photos').$type<string[]>().notNull().default([]),
  conditionRating: text('condition_rating').notNull().default('Good'), // Excellent | Good | Fair | Needs Attention
  generatedMaintenanceId: integer('generated_maintenance_id'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Contractors
export const contractors = pgTable('contractors', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  reference: text('reference').notNull().unique(),
  name: text('name').notNull(),
  companyName: text('company_name'),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  serviceCategories: jsonb('service_categories').$type<string[]>().notNull().default([]),
  serviceLocations: jsonb('service_locations').$type<string[]>().notNull().default([]),
  workingHours: text('working_hours').notNull().default('Mon-Sat 08:00 - 18:00'),
  availability: text('availability').notNull().default('Available'), // Available | Busy | On Leave
  completedJobsCount: integer('completed_jobs_count').notNull().default(0),
  missedAppointmentsCount: integer('missed_appointments_count').notNull().default(0),
  rating: integer('rating').notNull().default(5),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Maintenance Requests
export const maintenanceRequests = pgTable('maintenance_requests', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'cascade' }).notNull(),
  tenantId: integer('tenant_id').references(() => tenants.id, { onDelete: 'set null' }),
  reportedByUserId: integer('reported_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(), // Plumbing | Electrical | Roofing | General Repairs | Appliances | Painting | Structural Issues
  priority: text('priority').notNull().default('Medium'), // Low | Medium | High | Urgent
  status: text('status').notNull().default('New'), // New | Under Review | Awaiting Contractor | Appointment Scheduled | Awaiting Approval | Work in Progress | Completed | Closed
  photos: jsonb('photos').$type<string[]>().notNull().default([]),
  preferredAppointmentDate: text('preferred_appointment_date'),
  accessInstructions: text('access_instructions'),
  internalNotes: text('internal_notes'),
  requiresApproval: boolean('requires_approval').notNull().default(false),
  dueDate: text('due_date'),
  completedAt: timestamp('completed_at'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 11. Contractor Assignments
export const contractorAssignments = pgTable('contractor_assignments', {
  id: serial('id').primaryKey(),
  maintenanceRequestId: integer('maintenance_request_id').references(() => maintenanceRequests.id, { onDelete: 'cascade' }).notNull(),
  contractorId: integer('contractor_id').references(() => contractors.id, { onDelete: 'cascade' }).notNull(),
  assignedByUserId: integer('assigned_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  appointmentDate: text('appointment_date'),
  appointmentTime: text('appointment_time'),
  attendanceStatus: text('attendance_status').notNull().default('Scheduled'), // Scheduled | Confirmed | On Site | Completed | Missed
  workProgress: text('work_progress'),
  partsRequired: text('parts_required'),
  recommendations: text('recommendations'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 12. Quotations
export const quotations = pgTable('quotations', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  maintenanceRequestId: integer('maintenance_request_id').references(() => maintenanceRequests.id, { onDelete: 'cascade' }).notNull(),
  contractorId: integer('contractor_id').references(() => contractors.id, { onDelete: 'cascade' }).notNull(),
  submittedByUserId: integer('submitted_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  jobDescription: text('job_description').notNull(),
  quotedAmount: integer('quoted_amount').notNull(),
  submissionDate: text('submission_date').notNull(),
  supportingDocuments: jsonb('supporting_documents').$type<QuotationDocument[]>().notNull().default([]),
  status: text('status').notNull().default('Pending Approval'), // Pending Approval | Approved | Rejected | More Information Required
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 13. Approvals
export const approvals = pgTable('approvals', {
  id: serial('id').primaryKey(),
  quotationId: integer('quotation_id').references(() => quotations.id, { onDelete: 'cascade' }).notNull(),
  maintenanceRequestId: integer('maintenance_request_id').references(() => maintenanceRequests.id, { onDelete: 'cascade' }).notNull(),
  decidedByUserId: integer('decided_by_user_id').references(() => users.id, { onDelete: 'set null' }).notNull(),
  decision: text('decision').notNull(), // Approved | Rejected | More Information Required
  comments: text('comments'),
  decidedAt: timestamp('decided_at').defaultNow().notNull(),
});

// 14. Expenses
export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'cascade' }).notNull(),
  maintenanceRequestId: integer('maintenance_request_id').references(() => maintenanceRequests.id, { onDelete: 'set null' }),
  quotationId: integer('quotation_id').references(() => quotations.id, { onDelete: 'set null' }),
  contractorId: integer('contractor_id').references(() => contractors.id, { onDelete: 'set null' }),
  category: text('category').notNull(),
  description: text('description').notNull(),
  approvedAmount: integer('approved_amount').notNull().default(0),
  actualAmount: integer('actual_amount').notNull(),
  expenseDate: text('expense_date').notNull(),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 15. Support Tickets
export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  submittedByUserId: integer('submitted_by_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'set null' }),
  category: text('category').notNull(), // Maintenance Enquiry | Tenancy Enquiry | Rental Information | Property Viewing | Inspection | Complaint | General Enquiry
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  priority: text('priority').notNull().default('Medium'),
  status: text('status').notNull().default('New'), // New | Assigned | In Progress | Awaiting Response | Resolved | Closed
  assignedStaffId: integer('assigned_staff_id').references(() => users.id, { onDelete: 'set null' }),
  response: text('response'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 16. Communications
export const communications = pgTable('communications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  landlordId: integer('landlord_id').references(() => landlords.id, { onDelete: 'set null' }),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'set null' }),
  maintenanceRequestId: integer('maintenance_request_id').references(() => maintenanceRequests.id, { onDelete: 'set null' }),
  supportTicketId: integer('support_ticket_id').references(() => supportTickets.id, { onDelete: 'set null' }),
  channel: text('channel').notNull().default('In-App'),
  direction: text('direction').notNull().default('Outbound'),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  senderName: text('sender_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 17. Notifications
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  targetRole: text('target_role'),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  entityType: text('entity_type'),
  entityId: integer('entity_id'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 18. Market Research Listings
export const marketResearchListings = pgTable('market_research_listings', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  title: text('title').notNull(),
  location: text('location').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  propertyType: text('property_type').notNull(),
  bedrooms: integer('bedrooms').notNull().default(0),
  advertisedPrice: integer('advertised_price').notNull(),
  rentalPeriod: text('rental_period').notNull().default('Annual'),
  features: jsonb('features').$type<string[]>().notNull().default([]),
  description: text('description'),
  sourceUrl: text('source_url'),
  sourceDomain: text('source_domain'),
  fingerprint: text('fingerprint').notNull().unique(),
  collectedDate: text('collected_date').notNull(),
  reviewStatus: text('review_status').notNull().default('Pending Review'), // Pending Review | Reviewed | Archived
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 19. Property Activity History
export const propertyActivityHistory = pgTable('property_activity_history', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id').references(() => properties.id, { onDelete: 'cascade' }).notNull(),
  actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  actorName: text('actor_name').notNull(),
  activityType: text('activity_type').notNull(),
  summary: text('summary').notNull(),
  details: text('details'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const landlordsRelations = relations(landlords, ({ many }) => ({
  properties: many(properties),
}));

export const propertiesRelations = relations(properties, ({ one, many }) => ({
  landlord: one(landlords, {
    fields: [properties.landlordId],
    references: [landlords.id],
  }),
  tenancies: many(tenancies),
  maintenanceRequests: many(maintenanceRequests),
  inspections: many(inspections),
  activityHistory: many(propertyActivityHistory),
}));
