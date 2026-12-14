import { NextResponse } from "next/server";
import { db } from "@/db";
import { opdReferenceRules } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

const defaults = {
  categories: ["GENERAL", "CASH", "CREDIT", "PACKAGE", "AYUSHMAN", "TPA / INSURANCE", "GOVERNMENT"],
  visitTypes: ["NEW CONSULTATION", "FOLLOW-UP", "REVIEW", "EMERGENCY", "INVESTIGATION ONLY", "PROCEDURE"],
  paymentModes: ["CASH", "CARD", "UPI", "NEFT", "CHEQUE / DD", "CREDIT", "TPA / INSURANCE"],
  clinicalReferences: ["Diagnosis library", "Chief complaints", "Allergy categories", "Follow-up advice", "Prescription profiles"],
};

function mapRows(rows) {
  return rows.reduce((result, row) => {
    const key = row.ruleType === "category" ? "categories" : row.ruleType === "visit_type" ? "visitTypes" : row.ruleType === "payment_mode" ? "paymentModes" : "clinicalReferences";
    result[key].push(row.name);
    return result;
  }, { categories: [], visitTypes: [], paymentModes: [], clinicalReferences: [] });
}

export async function GET() {
  try {
    const rows = await db.select().from(opdReferenceRules).where(eq(opdReferenceRules.isActive, true)).orderBy(asc(opdReferenceRules.ruleType), asc(opdReferenceRules.sortOrder), asc(opdReferenceRules.name));
    return NextResponse.json(rows.length ? mapRows(rows) : defaults);
  } catch (error) {
    return NextResponse.json({ ...defaults, degraded: true });
  }
}

export async function PUT(request) {
  const session = await getCurrentSession();
  if (!session || !["super_admin", "hospital_admin"].includes(session.roleSlug)) return NextResponse.json({ error: "Admin clearance required" }, { status: 403 });
  const body = await request.json();
  const groups = [["category", body.categories], ["visit_type", body.visitTypes], ["payment_mode", body.paymentModes], ["clinical_reference", body.clinicalReferences]];
  if (groups.some(([, values]) => !Array.isArray(values) || values.some((value) => typeof value !== "string" || !value.trim()))) return NextResponse.json({ error: "Invalid OPD rule values" }, { status: 400 });
  try {
    await db.transaction(async (tx) => {
      await tx.delete(opdReferenceRules);
      for (const [ruleType, values] of groups) {
        if (values.length) await tx.insert(opdReferenceRules).values(values.map((name, index) => ({ ruleType, name: name.trim(), sortOrder: index })));
      }
    });
    await logAuditEvent({ userId: session.id, userEmail: session.email, userRole: session.roleSlug, action: "UPDATE", module: "OPD", resource: "Reference rules", resourceId: "opd-reference-rules", afterState: body, reason: "Updated OPD reference rules" });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
