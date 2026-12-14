import { NextResponse } from "next/server";
import { db } from "@/db";
import { services, tariffs, departments } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sList = await db
      .select({
        id: services.id,
        name: services.name,
        code: services.code,
        category: services.category,
        basePrice: services.basePrice,
        taxPercent: services.taxPercent,
        isActive: services.isActive,
        departmentName: departments.name,
      })
      .from(services)
      .leftJoin(departments, eq(services.departmentId, departments.id))
      .orderBy(services.name);

    const tList = await db.select().from(tariffs);

    return NextResponse.json({
      services: sList,
      tariffs: tList,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getCurrentSession();
    if (!session || (session.roleSlug !== "super_admin" && session.roleSlug !== "hospital_admin")) {
      return NextResponse.json({ error: "Forbidden: Admin clearance required" }, { status: 403 });
    }

    const body = await request.json();
    const { name, code, category, basePrice, departmentId } = body;

    if (!name || !code || !category || !basePrice) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const insertedService = await db
      .insert(services)
      .values({
        name,
        code: code.toUpperCase().trim(),
        category,
        basePrice: String(basePrice),
        departmentId: departmentId || null,
        isActive: true,
      })
      .returning();

    const sId = insertedService[0].id;

    // Create default tariff
    await db.insert(tariffs).values({
      serviceId: sId,
      planName: "STANDARD",
      rate: String(basePrice),
      isActive: true,
    });

    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "CREATE",
      module: "ADMIN",
      resource: "ServiceMaster",
      resourceId: String(sId),
      afterState: insertedService[0],
      reason: `Created clinical service ${name} with tariff`,
    });

    return NextResponse.json({ success: true, service: insertedService[0] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = await getCurrentSession();
    if (!session || !["super_admin", "hospital_admin"].includes(session.roleSlug)) {
      return NextResponse.json({ error: "Forbidden: Admin clearance required" }, { status: 403 });
    }
    const body = await request.json();
    const id = Number(body.id);
    if (!id || !body.name || !body.code || !body.category || Number(body.basePrice) < 0) {
      return NextResponse.json({ error: "Valid service details are required" }, { status: 400 });
    }
    const before = await db.select().from(services).where(eq(services.id, id)).limit(1);
    if (!before[0]) return NextResponse.json({ error: "Service not found" }, { status: 404 });
    const updated = await db.update(services).set({
      name: body.name.trim(),
      code: body.code.toUpperCase().trim(),
      category: body.category,
      basePrice: String(body.basePrice),
      isActive: body.isActive !== false,
      updatedAt: new Date(),
    }).where(eq(services.id, id)).returning();
    await db.update(tariffs).set({ rate: String(body.basePrice), isActive: body.isActive !== false }).where(eq(tariffs.serviceId, id));
    await logAuditEvent({ userId: session.id, userEmail: session.email, userRole: session.roleSlug, action: "UPDATE", module: "ADMIN", resource: "ServiceMaster", resourceId: String(id), beforeState: before[0], afterState: updated[0], reason: `${updated[0].isActive ? "Updated" : "Deactivated"} clinical service ${updated[0].name}` });
    return NextResponse.json({ success: true, service: updated[0] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

