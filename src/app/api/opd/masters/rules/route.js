import { NextResponse } from "next/server";
import { db } from "@/db";
import { opdReferenceRules, opdMasterCategories } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

function mapRows(rows) {
  return rows.reduce((result, row) => {
    const key = row.ruleType === "category" ? "categories" : row.ruleType === "visit_type" ? "visitTypes" : row.ruleType === "payment_mode" ? "paymentModes" : "clinicalReferences";
    result[key].push(row.name);
    return result;
  }, { categories: [], visitTypes: [], paymentModes: [], clinicalReferences: [] });
}

async function emptyStateFromHis() {
  const categories = await db
    .select({ name: opdMasterCategories.name })
    .from(opdMasterCategories)
    .where(eq(opdMasterCategories.isActive, true))
    .orderBy(asc(opdMasterCategories.name));

  return {
    categories: categories.map((row) => row.name),
    visitTypes: [],
    paymentModes: [],
    clinicalReferences: [],
    source: categories.length ? "his_master_categories" : "empty",
  };
}

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(opdReferenceRules)
      .where(eq(opdReferenceRules.isActive, true))
      .orderBy(asc(opdReferenceRules.ruleType), asc(opdReferenceRules.sortOrder), asc(opdReferenceRules.name));

    if (rows.length) {
      return NextResponse.json({ ...mapRows(rows), source: "opd_reference_rules" });
    }

    return NextResponse.json(await emptyStateFromHis());
  } catch (error) {
    return NextResponse.json({
      categories: [],
      visitTypes: [],
      paymentModes: [],
      clinicalReferences: [],
      degraded: true,
      error: error.message,
    });
  }
}

export async function PUT(request) {
  const session = await getCurrentSession();
  if (!session || !["super_admin", "hospital_admin"].includes(session.roleSlug)) {
    return NextResponse.json({ error: "Admin clearance required" }, { status: 403 });
  }
  const body = await request.json();
  const groups = [
    ["category", body.categories],
    ["visit_type", body.visitTypes],
    ["payment_mode", body.paymentModes],
    ["clinical_reference", body.clinicalReferences],
  ];
  if (groups.some(([, values]) => !Array.isArray(values) || values.some((value) => typeof value !== "string" || !value.trim()))) {
    return NextResponse.json({ error: "Invalid OPD rule values" }, { status: 400 });
  }
  try {
    await db.transaction(async (tx) => {
      await tx.delete(opdReferenceRules);
      for (const [ruleType, values] of groups) {
        if (values.length) {
          await tx.insert(opdReferenceRules).values(
            values.map((name, index) => ({ ruleType, name: name.trim(), sortOrder: index }))
          );
        }
      }
    });
    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "UPDATE",
      module: "OPD",
      resource: "Reference rules",
      resourceId: "opd-reference-rules",
      afterState: body,
      reason: "Updated OPD reference rules",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
