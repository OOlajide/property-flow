export const NIGERIAN_STATES = [
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'FCT Abuja',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
] as const;

export const MAJOR_NIGERIAN_CITIES = [
  'Lagos',
  'Abuja',
  'Port Harcourt',
  'Ibadan',
  'Benin City',
  'Enugu',
  'Kano',
  'Kaduna',
  'Abeokuta',
  'Uyo',
  'Owerri',
  'Ilorin',
] as const;

export const NIGERIAN_NEIGHBOURHOODS = [
  'Lekki',
  'Ajah',
  'Ikoyi',
  'Victoria Island',
  'Ikeja',
  'Yaba',
  'Surulere',
  'Gbagada',
  'Magodo',
  'Wuse',
  'Maitama',
  'Gwarinpa',
  'Asokoro',
  'Jabi',
  'GRA Port Harcourt',
  'Bodija',
] as const;

export const PROPERTY_TYPES = [
  'Apartment / Flat',
  'Detached Duplex',
  'Semi-Detached Duplex',
  'Terrace Townhome',
  'Penthouse',
  'Bungalow',
  'Office Suite',
  'Commercial Plaza',
  'Warehouse / Industrial',
] as const;

export const PROPERTY_STATUSES = [
  'Available',
  'Occupied',
  'Under Maintenance',
  'Under Inspection',
  'Unavailable',
] as const;

export const TENANCY_STATUSES = [
  'Pending',
  'Active',
  'Notice Given',
  'Expiring Soon',
  'Expired',
  'Terminated',
] as const;

export const VIEWING_STATUSES = [
  'Requested',
  'Confirmed',
  'Rescheduled',
  'Completed',
  'Cancelled',
] as const;

export const MAINTENANCE_CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Roofing',
  'General Repairs',
  'Appliances',
  'Painting',
  'Structural Issues',
] as const;

export const MAINTENANCE_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

export const MAINTENANCE_STATUSES = [
  'New',
  'Under Review',
  'Awaiting Contractor',
  'Appointment Scheduled',
  'Awaiting Approval',
  'Work in Progress',
  'Completed',
  'Closed',
] as const;

export const APPROVAL_STATUSES = [
  'Pending Approval',
  'Approved',
  'Rejected',
  'More Information Required',
] as const;

export const SUPPORT_CATEGORIES = [
  'Maintenance Enquiry',
  'Tenancy Enquiry',
  'Rental Information',
  'Property Viewing',
  'Inspection',
  'Complaint',
  'General Enquiry',
] as const;

export const SUPPORT_STATUSES = [
  'New',
  'Assigned',
  'In Progress',
  'Awaiting Response',
  'Resolved',
  'Closed',
] as const;

export const USER_ROLES = [
  'Administrator',
  'Property Manager',
  'Landlord',
  'Tenant',
  'Contractor',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function formatNaira(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₦0';
  return `₦${Math.round(num).toLocaleString('en-NG')}`;
}

export function isValidNigerianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s()-]/g, '');
  return /^(\+234|234|0)[789][01]\d{8}$/.test(cleaned);
}
