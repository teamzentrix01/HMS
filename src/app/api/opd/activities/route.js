import { NextResponse } from "next/server";
import { db } from "@/db";
import { opdActivities, patients, encounters } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

export async function GET(request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get("patientId");
  const encounterId = searchParams.get("encounterId");
  const conditions = [];
  if (patientId) conditions.push(eq(opdActivities.patientId, parseInt(patientId, 10)));
  if (encounterId) conditions.push(eq(opdActivities.encounterId, parseInt(encounterId, 10)));
  const activities = await db
    .select({
      id: opdActivities.id,
      patientId: opdActivities.patientId,
      encounterId: opdActivities.encounterId,
      activityType: opdActivities.activityType,
      title: opdActivities.title,
      details: opdActivities.details,
      status: opdActivities.status,
      createdAt: opdActivities.createdAt,
      patientUhid: patients.uhid,
      encounterNumber: encounters.encounterNumber,
    })
    .from(opdActivities)
    .innerJoin(patients, eq(opdActivities.patientId, patients.id))
    .leftJoin(encounters, eq(opdActivities.encounterId, encounters.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(opdActivities.createdAt));
  return NextResponse.json({ activities });
}

export async function POST(request) {
  try {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    const { patientId, encounterId, activityType, title, details = {} } = body;
    const allowedTypes = ["FOLLOW_UP", "SERVICE_ADVICE", "VACCINATION", "CERTIFICATE", "DOCUMENT", "BILLING"];
    if (!patientId || !activityType || !title || !allowedTypes.includes(activityType)) {
      return NextResponse.json({ error: "Patient, activity type, and title are required." }, { status: 400 });
    }
    const [activity] = await db.insert(opdActivities).values({
      patientId: parseInt(patientId, 10),
      encounterId: encounterId ? parseInt(encounterId, 10) : null,
      activityType,
      title: title.trim(),
      details,
      createdById: session.id,
    }).returning();
    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "CREATE",
      module: "OPD",
      resource: "OpdActivity",
      resourceId: String(activity.id),
      afterState: activity,
      reason: `${activityType}: ${title}`,
    });
    return NextResponse.json({ success: true, activity });
  } catch (err) {
    console.error("OPD activity error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
