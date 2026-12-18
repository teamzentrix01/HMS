import { NextResponse } from "next/server";
import { and, asc, count, eq, ilike, max, or } from "drizzle-orm";
import { db } from "@/db";
import {
  departments,
  opdLegacyDepartments,
  opdLegacyDoctors,
  opdLegacyServices,
  opdLegacyTariffs,
} from "@/db/schema";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

const ADMIN_ROLES = ["super_admin", "hospital_admin"];
const PAGE_SIZE_MAX = 100;

function paging(searchParams) {
  const page = Math.max(
    1,
    Number.parseInt(searchParams.get("page") || "1", 10) || 1,
  );
  const limit = Math.min(
    PAGE_SIZE_MAX,
    Math.max(10, Number.parseInt(searchParams.get("limit") || "10", 10) || 10),
  );
  return { page, limit, offset: (page - 1) * limit };
}

function response(data, page, limit, totalRecords) {
  const totalPages = Math.ceil(totalRecords / limit);
  return NextResponse.json({
    data,
    pagination: {
      page,
      limit,
      totalRecords,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  });
}

export async function GET(request) {
  const session = await getCurrentSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const entity = searchParams.get("entity") || "services";
  const query = searchParams.get("q")?.trim() || "";
  const { page, limit, offset } = paging(searchParams);
  const pattern = `%${query}%`;

  try {
    if (entity === "departments") {
      const where = query
        ? or(
            ilike(departments.name, pattern),
            ilike(departments.code, pattern),
            ilike(departments.type, pattern),
          )
        : undefined;
      const [rows, total] = await Promise.all([
        db
          .select()
          .from(departments)
          .where(where)
          .orderBy(asc(departments.name))
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(departments).where(where),
      ]);
      return response(rows, page, limit, Number(total[0]?.value || 0));
    }
    if (entity === "doctors") {
      const where = query
        ? or(
            ilike(opdLegacyDoctors.name, pattern),
            ilike(opdLegacyDoctors.qualification, pattern),
            ilike(opdLegacyDoctors.designation, pattern),
            ilike(opdLegacyDoctors.registrationNumber, pattern),
          )
        : undefined;
      const [rows, total, legacyDepartments] = await Promise.all([
        db
          .select()
          .from(opdLegacyDoctors)
          .where(where)
          .orderBy(asc(opdLegacyDoctors.name))
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(opdLegacyDoctors).where(where),
        db.select().from(opdLegacyDepartments),
      ]);
      const departmentById = new Map(
        legacyDepartments.map((department) => [
          department.legacyId,
          department.name,
        ]),
      );
      return response(
        rows.map((row) => ({
          ...row,
          departmentName: row.legacyDepartmentId
            ? departmentById.get(row.legacyDepartmentId) || null
            : null,
        })),
        page,
        limit,
        Number(total[0]?.value || 0),
      );
    }
    if (entity === "services") {
      const where = query
        ? or(
            ilike(opdLegacyServices.name, pattern),
            ilike(opdLegacyServices.code, pattern),
            ilike(opdLegacyServices.baseCharge, pattern),
          )
        : undefined;
      const [rows, total] = await Promise.all([
        db
          .select()
          .from(opdLegacyServices)
          .where(where)
          .orderBy(asc(opdLegacyServices.name))
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(opdLegacyServices).where(where),
      ]);
      return response(rows, page, limit, Number(total[0]?.value || 0));
    }
    if (entity === "tariffs") {
      const where = query
        ? or(
            ilike(opdLegacyTariffs.name, pattern),
            ilike(opdLegacyTariffs.billingFlag, pattern),
            ilike(opdLegacyTariffs.visitFlag, pattern),
          )
        : undefined;
      const [rows, total] = await Promise.all([
        db
          .select()
          .from(opdLegacyTariffs)
          .where(where)
          .orderBy(asc(opdLegacyTariffs.name))
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(opdLegacyTariffs).where(where),
      ]);
      return response(rows, page, limit, Number(total[0]?.value || 0));
    }
    return NextResponse.json(
      { error: "Unsupported OPD master entity" },
      { status: 400 },
    );
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const session = await getCurrentSession();
  if (!session || !ADMIN_ROLES.includes(session.roleSlug))
    return NextResponse.json(
      { error: "Admin clearance required" },
      { status: 403 },
    );
  const body = await request.json();
  const entity = body.entity;
  try {
    let created;
    if (entity === "department") {
      if (!body.name?.trim() || !body.code?.trim() || !body.type)
        return NextResponse.json(
          { error: "Department name, code and type are required" },
          { status: 400 },
        );
      created = (
        await db
          .insert(departments)
          .values({
            name: body.name.trim(),
            code: body.code.trim().toUpperCase(),
            type: body.type,
            description: body.description || null,
            headOfDepartment: body.headOfDepartment || null,
            phoneExtension: body.phoneExtension || null,
            isActive: body.isActive !== false,
          })
          .returning()
      )[0];
    } else if (entity === "doctor") {
      if (!body.name?.trim())
        return NextResponse.json(
          { error: "Doctor name is required" },
          { status: 400 },
        );
      const last = await db
        .select({ value: max(opdLegacyDoctors.legacyId) })
        .from(opdLegacyDoctors);
      created = (
        await db
          .insert(opdLegacyDoctors)
          .values({
            legacyId: Number(last[0]?.value || 0) + 1,
            name: body.name.trim(),
            registrationNumber: body.registrationNumber || null,
            legacyDepartmentId: body.legacyDepartmentId
              ? Number(body.legacyDepartmentId)
              : null,
            qualification: body.qualification || null,
            designation: body.designation || null,
            visitFlag: body.visitFlag || null,
            isActive: body.isActive !== false,
            sourceSystem: "HMS",
          })
          .returning()
      )[0];
    } else if (entity === "service") {
      if (!body.name?.trim())
        return NextResponse.json(
          { error: "Service name is required" },
          { status: 400 },
        );
      const last = await db
        .select({ value: max(opdLegacyServices.legacyId) })
        .from(opdLegacyServices);
      created = (
        await db
          .insert(opdLegacyServices)
          .values({
            legacyId: Number(last[0]?.value || 0) + 1,
            name: body.name.trim(),
            code: body.code?.trim() || null,
            legacyHeadId: body.legacyHeadId ? Number(body.legacyHeadId) : null,
            baseCharge: body.baseCharge == null ? "0" : String(body.baseCharge),
            isActive: body.isActive !== false,
            sourceSystem: "HMS",
          })
          .returning()
      )[0];
    } else if (entity === "tariff") {
      if (!body.name?.trim())
        return NextResponse.json(
          { error: "Tariff name is required" },
          { status: 400 },
        );
      const last = await db
        .select({ value: max(opdLegacyTariffs.legacyId) })
        .from(opdLegacyTariffs);
      created = (
        await db
          .insert(opdLegacyTariffs)
          .values({
            legacyId: Number(last[0]?.value || 0) + 1,
            name: body.name.trim(),
            percentage: body.percentage || null,
            billingFlag: body.billingFlag || null,
            visitFlag: body.visitFlag || null,
            bedChargeFlag: body.bedChargeFlag || null,
            isActive: body.isActive !== false,
          })
          .returning()
      )[0];
    } else
      return NextResponse.json(
        { error: "Unsupported OPD master entity" },
        { status: 400 },
      );

    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "CREATE",
      module: "OPD_MASTERS",
      resource: entity,
      resourceId: String(created.id),
      afterState: created,
      reason: `Created OPD ${entity}`,
    });
    return NextResponse.json({ success: true, data: created });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = await getCurrentSession();
  if (!session || !ADMIN_ROLES.includes(session.roleSlug))
    return NextResponse.json(
      { error: "Admin clearance required" },
      { status: 403 },
    );
  const body = await request.json();
  const id = Number(body.id);
  if (!id)
    return NextResponse.json(
      { error: "Record id is required" },
      { status: 400 },
    );
  try {
    let before;
    let updated;
    if (body.entity === "department") {
      before = (
        await db
          .select()
          .from(departments)
          .where(eq(departments.id, id))
          .limit(1)
      )[0];
      if (!before)
        return NextResponse.json(
          { error: "Department not found" },
          { status: 404 },
        );
      updated = (
        await db
          .update(departments)
          .set({
            name: body.name.trim(),
            code: body.code.trim().toUpperCase(),
            type: body.type,
            description: body.description || null,
            headOfDepartment: body.headOfDepartment || null,
            phoneExtension: body.phoneExtension || null,
            isActive: body.isActive !== false,
            updatedAt: new Date(),
          })
          .where(eq(departments.id, id))
          .returning()
      )[0];
    } else if (body.entity === "doctor") {
      before = (
        await db
          .select()
          .from(opdLegacyDoctors)
          .where(eq(opdLegacyDoctors.id, id))
          .limit(1)
      )[0];
      if (!before)
        return NextResponse.json(
          { error: "Doctor not found" },
          { status: 404 },
        );
      updated = (
        await db
          .update(opdLegacyDoctors)
          .set({
            name: body.name.trim(),
            registrationNumber: body.registrationNumber || null,
            legacyDepartmentId: body.legacyDepartmentId
              ? Number(body.legacyDepartmentId)
              : null,
            qualification: body.qualification || null,
            designation: body.designation || null,
            visitFlag: body.visitFlag || null,
            isActive: body.isActive !== false,
            updatedAt: new Date(),
          })
          .where(eq(opdLegacyDoctors.id, id))
          .returning()
      )[0];
    } else if (body.entity === "service") {
      before = (
        await db
          .select()
          .from(opdLegacyServices)
          .where(eq(opdLegacyServices.id, id))
          .limit(1)
      )[0];
      if (!before)
        return NextResponse.json(
          { error: "Service not found" },
          { status: 404 },
        );
      updated = (
        await db
          .update(opdLegacyServices)
          .set({
            name: body.name.trim(),
            code: body.code?.trim() || null,
            legacyHeadId: body.legacyHeadId ? Number(body.legacyHeadId) : null,
            baseCharge:
              body.baseCharge == null
                ? before.baseCharge
                : String(body.baseCharge),
            isActive: body.isActive !== false,
            updatedAt: new Date(),
          })
          .where(eq(opdLegacyServices.id, id))
          .returning()
      )[0];
    } else if (body.entity === "tariff") {
      before = (
        await db
          .select()
          .from(opdLegacyTariffs)
          .where(eq(opdLegacyTariffs.id, id))
          .limit(1)
      )[0];
      if (!before)
        return NextResponse.json(
          { error: "Tariff not found" },
          { status: 404 },
        );
      updated = (
        await db
          .update(opdLegacyTariffs)
          .set({
            name: body.name.trim(),
            percentage: body.percentage || null,
            billingFlag: body.billingFlag || null,
            visitFlag: body.visitFlag || null,
            bedChargeFlag: body.bedChargeFlag || null,
            isActive: body.isActive !== false,
            updatedAt: new Date(),
          })
          .where(eq(opdLegacyTariffs.id, id))
          .returning()
      )[0];
    } else
      return NextResponse.json(
        { error: "Unsupported OPD master entity" },
        { status: 400 },
      );
    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "UPDATE",
      module: "OPD_MASTERS",
      resource: body.entity,
      resourceId: String(id),
      beforeState: before,
      afterState: updated,
      reason: `Updated OPD ${body.entity}`,
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
