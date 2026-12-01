"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notification } from "@/db/schema";
import { requireUser } from "@/lib/session";

export async function markAllRead() {
  const current = await requireUser();
  await db.update(notification).set({ readAt: new Date() }).where(and(eq(notification.userId, current.user.id), isNull(notification.readAt)));
  revalidatePath("/notifications");
}

export async function markRead(notificationId: string) {
  const current = await requireUser();
  await db.update(notification).set({ readAt: new Date() }).where(and(eq(notification.id, notificationId), eq(notification.userId, current.user.id)));
  revalidatePath("/notifications");
}
