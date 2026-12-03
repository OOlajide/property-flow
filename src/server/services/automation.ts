import { and, eq, lt, ne } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  notifications,
  propertyActivityHistory,
  tenancies,
  maintenanceRequests,
} from '../../db/schema.ts';
import type { UserRole } from '../../lib/nigerianData.ts';

export function makeReference(prefix: string): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ts = Date.now().toString().slice(-3);
  return `${prefix}-${year}-${rand}${ts}`;
}

export async function createNotification(params: {
  userId?: number | null;
  targetRole?: UserRole | null;
  type: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: number;
}) {
  try {
    await db.insert(notifications).values({
      userId: params.userId ?? null,
      targetRole: params.targetRole ?? null,
      type: params.type,
      title: params.title,
      message: params.message,
      entityType: params.entityType ?? null,
      entityId: params.entityId ?? null,
      isRead: false,
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
}

export async function logPropertyActivity(params: {
  propertyId: number;
  actorUserId?: number | null;
  actorName: string;
  activityType: string;
  summary: string;
  details?: string;
}) {
  try {
    await db.insert(propertyActivityHistory).values({
      propertyId: params.propertyId,
      actorUserId: params.actorUserId ?? null,
      actorName: params.actorName,
      activityType: params.activityType,
      summary: params.summary,
      details: params.details ?? null,
    });
  } catch (error) {
    console.error('Failed to log property activity:', error);
  }
}

let lastAutomationRunAt = 0;

export async function runScheduledAutomationChecks(force = false): Promise<{
  expiringUpdated: number;
  expiredUpdated: number;
  overdueAlertsCreated: number;
}> {
  const nowMs = Date.now();
  if (!force && nowMs - lastAutomationRunAt < 5 * 60 * 1000) {
    return { expiringUpdated: 0, expiredUpdated: 0, overdueAlertsCreated: 0 };
  }
  lastAutomationRunAt = nowMs;

  let expiringUpdated = 0;
  let expiredUpdated = 0;
  let overdueAlertsCreated = 0;

  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const in45DaysStr = new Date(nowMs + 45 * 86400000).toISOString().slice(0, 10);

    // 1. Check active tenancies for upcoming expiry or already expired
    const activeTenancies = await db
      .select()
      .from(tenancies)
      .where(eq(tenancies.status, 'Active'));

    for (const t of activeTenancies) {
      if (t.endDate < todayStr) {
        await db
          .update(tenancies)
          .set({ status: 'Expired' })
          .where(eq(tenancies.id, t.id));
        expiredUpdated++;
        await createNotification({
          targetRole: 'Property Manager',
          type: 'tenancy_expired',
          title: `Tenancy Expired: ${t.reference}`,
          message: `Tenancy ${t.reference} ended on ${t.endDate}. Please initiate renewal or handover.`,
          entityType: 'tenancy',
          entityId: t.id,
        });
      } else if (t.endDate <= in45DaysStr) {
        await db
          .update(tenancies)
          .set({ status: 'Expiring Soon' })
          .where(eq(tenancies.id, t.id));
        expiringUpdated++;
        await createNotification({
          targetRole: 'Property Manager',
          type: 'tenancy_expiry',
          title: `Upcoming Tenancy Expiry: ${t.reference}`,
          message: `Tenancy ${t.reference} is due to expire on ${t.endDate}.`,
          entityType: 'tenancy',
          entityId: t.id,
        });
      }
    }

    // 2. Check overdue maintenance requests
    const overdueJobs = await db
      .select()
      .from(maintenanceRequests)
      .where(
        and(
          lt(maintenanceRequests.dueDate, todayStr),
          ne(maintenanceRequests.status, 'Completed'),
          ne(maintenanceRequests.status, 'Closed')
        )
      );

    for (const job of overdueJobs) {
      const existingAlerts = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.type, 'maintenance_overdue'),
            eq(notifications.entityId, job.id)
          )
        )
        .limit(1);

      if (existingAlerts.length === 0) {
        await createNotification({
          targetRole: 'Property Manager',
          type: 'maintenance_overdue',
          title: `Overdue Maintenance: ${job.reference}`,
          message: `${job.title} passed its due date (${job.dueDate}) and remains ${job.status}.`,
          entityType: 'maintenance',
          entityId: job.id,
        });
        overdueAlertsCreated++;
      }
    }
  } catch (error) {
    console.error('Automation check error:', error);
  }

  return { expiringUpdated, expiredUpdated, overdueAlertsCreated };
}
