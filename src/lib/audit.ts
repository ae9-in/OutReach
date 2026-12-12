import { prisma } from "./prisma";

export async function logActivity(params: {
  userId: string;
  schoolId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId,
        schoolId: params.schoolId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        detailsJson: params.details ? JSON.stringify(params.details) : null,
      },
    });
  } catch (err) {
    console.error("Failed to write activity log:", err);
  }
}

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type?: "INFO" | "REVIEW" | "ASSIGNMENT" | "FOLLOW_UP" | "SYSTEM";
  linkUrl?: string;
}) {
  try {
    await prisma.notification.create({
      data: {
        userId: params.userId,
        title: params.title,
        message: params.message,
        type: params.type ?? "INFO",
        linkUrl: params.linkUrl ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}
