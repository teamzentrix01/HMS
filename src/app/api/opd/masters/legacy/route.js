import { NextResponse } from "next/server";
import { db } from "@/db";
import { opdLegacyDepartments, opdServiceHeads, opdMasterCategories, opdMasterDiagnoses, opdLegacyDoctors, opdLegacyServices, opdLegacyTariffs, opdLegacyServiceRates, opdLegacyCategoryRates } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

function withoutSourceSystem(rows) {
  return rows.map(({ sourceSystem, ...rest }) => rest);
}

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const [departments, serviceHeads, categories, diagnoses, doctors, services, tariffs, serviceRates, categoryRates] = await Promise.all([
      db.select().from(opdLegacyDepartments).orderBy(asc(opdLegacyDepartments.name)),
      db.select().from(opdServiceHeads).orderBy(asc(opdServiceHeads.name)),
      db.select().from(opdMasterCategories).orderBy(asc(opdMasterCategories.name)),
      db.select().from(opdMasterDiagnoses).orderBy(asc(opdMasterDiagnoses.name)),
      db.select().from(opdLegacyDoctors).orderBy(asc(opdLegacyDoctors.name)),
      db.select().from(opdLegacyServices).orderBy(asc(opdLegacyServices.name)),
      db.select().from(opdLegacyTariffs).orderBy(asc(opdLegacyTariffs.name)),
      db.select().from(opdLegacyServiceRates),
      db.select().from(opdLegacyCategoryRates),
    ]);
    return NextResponse.json({
      departments: withoutSourceSystem(departments),
      serviceHeads: withoutSourceSystem(serviceHeads),
      categories: withoutSourceSystem(categories),
      diagnoses: withoutSourceSystem(diagnoses),
      doctors: withoutSourceSystem(doctors),
      services: withoutSourceSystem(services),
      tariffs,
      serviceRates,
      categoryRates,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["super_admin", "hospital_admin"].includes(session.roleSlug)) {
    return NextResponse.json({ error: "Forbidden: Admin clearance required" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id || !body.name?.trim()) return NextResponse.json({ error: "Valid service details are required" }, { status: 400 });
    const before = await db.select().from(opdLegacyServices).where(eq(opdLegacyServices.id, id)).limit(1);
    if (!before[0]) return NextResponse.json({ error: "Legacy service not found" }, { status: 404 });
    const updated = await db.update(opdLegacyServices).set({
      name: body.name.trim(),
      code: body.code?.trim() || null,
      baseCharge: body.baseCharge == null ? before[0].baseCharge : String(body.baseCharge),
      isActive: body.isActive !== false,
      updatedAt: new Date(),
    }).where(eq(opdLegacyServices.id, id)).returning();
    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "UPDATE",
      module: "OPD_MASTERS",
      resource: "LegacyServiceMaster",
      resourceId: String(updated[0].legacyId),
      beforeState: before[0],
      afterState: updated[0],
      reason: `${updated[0].isActive ? "Updated" : "Deactivated"} HIS service ${updated[0].name}`,
    });
    return NextResponse.json({ success: true, service: updated[0] });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
