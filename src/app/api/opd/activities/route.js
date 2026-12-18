import { NextResponse } from "next/server";
import { db, pool } from "@/db";
import { opdActivities, patients, encounters } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

export async function GET(request) {
  const session = await getCurrentSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  if (searchParams.get("report") === "his-patients") {
    const query = searchParams.get("q")?.trim() || null;
    const page = Math.max(Number(searchParams.get("page") || 1), 1);
    const pageSize = Math.min(
      Math.max(Number(searchParams.get("pageSize") || 25), 1),
      100,
    );
    const offset = (page - 1) * pageSize;
    try {
      const [countResult, result] = await Promise.all([
        pool.query(
          `SELECT COUNT(*)::int AS total FROM his_opd_report_rows WHERE source_table = 'h_ptmast' AND ($1::text IS NULL OR payload::text ILIKE '%' || $1::text || '%')`,
          [query],
        ),
        pool.query(
          `SELECT id, source_key, payload FROM his_opd_report_rows WHERE source_table = 'h_ptmast' AND ($1::text IS NULL OR payload::text ILIKE '%' || $1::text || '%') ORDER BY report_date DESC NULLS LAST, id DESC LIMIT $2 OFFSET $3`,
          [query, pageSize, offset],
        ),
      ]);
      return NextResponse.json({
        patients: result.rows.map((row) => normalizeLegacyPatient(row)),
        pagination: { page, pageSize, total: countResult.rows[0]?.total || 0 },
      });
    } catch (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }
  if (searchParams.get("report") === "his") {
    const allowedGroups = new Set([
      "registration",
      "clinical",
      "billing",
      "orders",
      "appointments",
    ]);
    const group = allowedGroups.has(searchParams.get("group"))
      ? searchParams.get("group")
      : "clinical";
    const from = searchParams.get("from") || null;
    const to = searchParams.get("to") || null;
    const query = searchParams.get("q")?.trim() || null;
    const exportAll = searchParams.get("export") === "1";
    const params = [group, from, to, query, exportAll ? 10000 : 100];
    const where = `report_group = $1::text AND ($2::date IS NULL OR report_date >= $2::date) AND ($3::date IS NULL OR report_date < ($3::date + INTERVAL '1 day')) AND ($4::text IS NULL OR payload::text ILIKE '%' || $4::text || '%')`;
    try {
      const [summary, rows] = await Promise.all([
        pool.query(
          `SELECT report_group, COUNT(*)::int AS total_rows, COUNT(DISTINCT source_table)::int AS source_tables, MIN(report_date) AS first_date, MAX(report_date) AS last_date FROM his_opd_report_rows WHERE ${where} GROUP BY report_group`,
          params.slice(0, 4),
        ),
        pool.query(
          `SELECT id, source_table, source_key, report_date, payload FROM his_opd_report_rows WHERE ${where} ORDER BY report_date DESC NULLS LAST, id DESC LIMIT $5`,
          params,
        ),
      ]);
      const [doctorRows, departmentRows, serviceRows, patientRows] =
        await Promise.all([
          pool.query("SELECT legacy_id, name FROM opd_legacy_doctors"),
          pool.query("SELECT legacy_id, name FROM opd_legacy_departments"),
          pool.query("SELECT legacy_id, name FROM opd_legacy_services"),
          pool.query(
            "SELECT payload FROM his_opd_report_rows WHERE source_table = 'h_ptmast'",
          ),
        ]);
      const doctors = new Map(
        doctorRows.rows.map((item) => [String(item.legacy_id), item.name]),
      );
      const departments = new Map(
        departmentRows.rows.map((item) => [String(item.legacy_id), item.name]),
      );
      const services = new Map(
        serviceRows.rows.map((item) => [String(item.legacy_id), item.name]),
      );
      const patientsByLegacyId = new Map();
      for (const item of patientRows.rows) {
        const payload = item.payload || {};
        const id = findPayloadValue(payload, ["ptmast_kid", "pt_kid"]);
        const name = findPayloadName(payload);
        if (id && name) patientsByLegacyId.set(String(id), name);
      }
      const enrichedRows = rows.rows.map((row) => ({
        ...row,
        resolved: resolveReportReferences(row.payload || {}, {
          doctors,
          departments,
          services,
          patients: patientsByLegacyId,
        }),
      }));
      return NextResponse.json({
        source: "HIS_SQLSERVER",
        summary: summary.rows[0] || { total_rows: 0, source_tables: 0 },
        rows: enrichedRows,
      });
    } catch (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }
  const patientId = searchParams.get("patientId");
  const encounterId = searchParams.get("encounterId");
  const conditions = [];
  if (patientId)
    conditions.push(eq(opdActivities.patientId, parseInt(patientId, 10)));
  if (encounterId)
    conditions.push(eq(opdActivities.encounterId, parseInt(encounterId, 10)));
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

function findPayloadValue(payload, keys) {
  for (const key of keys) {
    const found = Object.entries(payload).find(
      ([name, value]) =>
        name.toLowerCase() === key && value != null && value !== "",
    );
    if (found) return found[1];
  }
  return null;
}

function findPayloadName(payload) {
  const preferred = Object.entries(payload).find(([name, value]) => {
    const key = name.toLowerCase();
    return (
      value &&
      (key.includes("ptname") ||
        key.includes("patientname") ||
        key.includes("ename"))
    );
  });
  return preferred?.[1] || null;
}

function findPayloadPart(payload, parts) {
  const found = Object.entries(payload).find(([name, value]) => {
    const key = name.toLowerCase();
    return (
      value != null && value !== "" && parts.some((part) => key.includes(part))
    );
  });
  return found?.[1] ?? null;
}

function normalizeLegacyPatient(row) {
  const payload = row.payload || {};
  const fullName =
    findPayloadPart(payload, ["ptname", "patientname", "ename"]) ||
    "Patient record " + row.source_key;
  const nameParts = String(fullName).trim().split(/\s+/);
  return {
    id: row.id,
    legacyId:
      findPayloadValue(payload, ["ptmast_kid", "pt_kid"]) || row.source_key,
    uhid:
      findPayloadPart(payload, ["uhid", "regno", "reg_no", "patno", "ptno"]) ||
      row.source_key,
    firstName: nameParts.shift() || "Patient",
    lastName: nameParts.join(" "),
    gender: findPayloadPart(payload, ["gender", "sex"]),
    phone: findPayloadPart(payload, ["mobile", "mobno", "phone", "contact"]),
    city: findPayloadPart(payload, ["city"]),
    address: findPayloadPart(payload, ["address", "add1"]),
    emergencyContactName: findPayloadPart(payload, [
      "emergency",
      "guardian",
      "relation",
    ]),
    sourceKey: row.source_key,
    details: payload,
  };
}

function resolveReportReferences(payload, maps) {
  const resolved = {};
  const patientId = findPayloadValue(payload, [
    "ptopd_ptmastid",
    "trm_ptmastid",
  ]);
  const doctorId = findPayloadValue(payload, [
    "ptopd_consdocid",
    "trm_consdocid",
    "ptseradvice_docid",
    "docid",
  ]);
  const serviceId = findPayloadValue(payload, ["trd_sdtid", "sdtid"]);
  const departmentId = findPayloadValue(payload, ["doc_deptid", "deptid"]);
  const userEntry = Object.entries(payload).find(
    ([key, value]) =>
      value != null &&
      value !== "" &&
      (key.toLowerCase().includes("iusrid") ||
        key.toLowerCase().includes("iuserid")),
  );
  if (patientId) {
    resolved.patientId = patientId;
    resolved.patientName = maps.patients.get(String(patientId)) || null;
  }
  if (doctorId) {
    resolved.doctorId = doctorId;
    resolved.doctorName = maps.doctors.get(String(doctorId)) || null;
  }
  if (serviceId) {
    resolved.serviceId = serviceId;
    resolved.serviceName = maps.services.get(String(serviceId)) || null;
  }
  if (departmentId) {
    resolved.departmentId = departmentId;
    resolved.departmentName =
      maps.departments.get(String(departmentId)) || null;
  }
  if (userEntry) {
    resolved.userId = userEntry[1];
    resolved.userName = null;
  }
  return resolved;
}

export async function POST(request) {
  try {
    const session = await getCurrentSession();
    if (!session)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    const { patientId, encounterId, activityType, title, details = {} } = body;
    const allowedTypes = [
      "FOLLOW_UP",
      "SERVICE_ADVICE",
      "VACCINATION",
      "CERTIFICATE",
      "DOCUMENT",
      "BILLING",
    ];
    if (
      !patientId ||
      !activityType ||
      !title ||
      !allowedTypes.includes(activityType)
    ) {
      return NextResponse.json(
        { error: "Patient, activity type, and title are required." },
        { status: 400 },
      );
    }
    const [activity] = await db
      .insert(opdActivities)
      .values({
        patientId: parseInt(patientId, 10),
        encounterId: encounterId ? parseInt(encounterId, 10) : null,
        activityType,
        title: title.trim(),
        details,
        createdById: session.id,
      })
      .returning();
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
