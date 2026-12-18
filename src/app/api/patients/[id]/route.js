import { NextResponse } from "next/server";
import { db, pool } from "@/db";
import {
  patients,
  patientAllergies,
  patientConditions,
  encounters,
  vitals,
  consultationNotes,
  prescriptions,
  prescriptionItems,
  orders,
  orderItems,
  departments,
  users,
} from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

export async function GET(request, { params }) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const patientId = parseInt(id, 10);

    const patientRes = await db
      .select()
      .from(patients)
      .where(eq(patients.id, patientId))
      .limit(1);

    if (patientRes.length === 0) {
      const sourceResult = await pool.query(
        "SELECT id, source_key, payload FROM his_opd_report_rows WHERE source_table = 'h_ptmast' AND id = $1 LIMIT 1",
        [patientId],
      );
      if (!sourceResult.rows.length) {
        return NextResponse.json({ error: "Patient not found" }, { status: 404 });
      }
      const source = sourceResult.rows[0];
      const sourcePatient = normalizeHisPatient(source);
      return NextResponse.json({
        patient: sourcePatient,
        allergies: [],
        conditions: [],
        encounters: [],
        vitals: [],
        notes: [],
        orders: [],
        prescriptions: [],
        sourceReadOnly: true,
      });
    }

    const patient = patientRes[0];

    // Fetch related clinical details
    const allergies = await db
      .select()
      .from(patientAllergies)
      .where(eq(patientAllergies.patientId, patientId));

    const conditions = await db
      .select()
      .from(patientConditions)
      .where(eq(patientConditions.patientId, patientId));

    const pastEncounters = await db
      .select({
        id: encounters.id,
        encounterNumber: encounters.encounterNumber,
        encounterType: encounters.encounterType,
        status: encounters.status,
        chiefComplaint: encounters.chiefComplaint,
        arrivalTime: encounters.arrivalTime,
        dischargeTime: encounters.dischargeTime,
        departmentName: departments.name,
        doctorName: users.firstName,
      })
      .from(encounters)
      .leftJoin(departments, eq(encounters.departmentId, departments.id))
      .leftJoin(users, eq(encounters.doctorId, users.id))
      .where(eq(encounters.patientId, patientId))
      .orderBy(desc(encounters.arrivalTime));

    const pastVitals = await db
      .select()
      .from(vitals)
      .where(eq(vitals.patientId, patientId))
      .orderBy(desc(vitals.recordedAt))
      .limit(10);

    const pastNotes = await db
      .select({
        id: consultationNotes.id,
        encounterId: consultationNotes.encounterId,
        subjective: consultationNotes.subjective,
        objective: consultationNotes.objective,
        assessment: consultationNotes.assessment,
        plan: consultationNotes.plan,
        primaryDiagnosis: consultationNotes.primaryDiagnosis,
        secondaryDiagnosis: consultationNotes.secondaryDiagnosis,
        isSigned: consultationNotes.isSigned,
        signedAt: consultationNotes.signedAt,
        doctorName: users.firstName,
        createdAt: consultationNotes.createdAt,
      })
      .from(consultationNotes)
      .leftJoin(users, eq(consultationNotes.doctorId, users.id))
      .where(eq(consultationNotes.patientId, patientId))
      .orderBy(desc(consultationNotes.createdAt));

    const pastOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.patientId, patientId))
      .orderBy(desc(orders.createdAt));

    const pastPrescriptions = await db
      .select()
      .from(prescriptions)
      .where(eq(prescriptions.patientId, patientId))
      .orderBy(desc(prescriptions.createdAt));

    return NextResponse.json({
      patient,
      allergies,
      conditions,
      encounters: pastEncounters,
      vitals: pastVitals,
      notes: pastNotes,
      orders: pastOrders,
      prescriptions: pastPrescriptions,
    });
  } catch (err) {
    console.error("GET patient by ID error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

function sourceValue(payload, parts) {
  const item = Object.entries(payload || {}).find(([key, value]) => {
    const normalized = key.toLowerCase();
    return value != null && value !== "" && parts.some((part) => normalized.includes(part));
  });
  return item?.[1] ?? null;
}

function normalizeHisPatient(row) {
  const payload = row.payload || {};
  const fullName = sourceValue(payload, ["ptname", "patientname", "ename"]) || "Patient";
  const names = String(fullName).trim().split(/\s+/);
  return {
    id: row.id,
    legacyId: sourceValue(payload, ["ptmast_kid", "pt_kid"]) || row.source_key,
    uhid: sourceValue(payload, ["uhid", "regno", "patno", "ptno"]) || row.source_key,
    firstName: names.shift() || "Patient",
    lastName: names.join(" "),
    gender: sourceValue(payload, ["gender", "sex"]),
    phone: sourceValue(payload, ["mobile", "mobno", "phone"]),
    address: sourceValue(payload, ["address", "add1"]),
    city: sourceValue(payload, ["city"]),
    emergencyContactName: sourceValue(payload, ["emergency", "guardian", "efname"]),
    legacyDetails: payload,
    legacySource: true,
  };
}

export async function PATCH(request, { params }) {
  try {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    const patientId = parseInt(id, 10);
    if (!Number.isInteger(patientId)) return NextResponse.json({ error: "Invalid patient ID" }, { status: 400 });

    const body = await request.json();
    const allowed = ["firstName", "lastName", "dateOfBirth", "gender", "bloodGroup", "phone", "email", "address", "city", "state", "pincode", "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "nationalIdNumber", "fatherHusbandName", "motherName", "religion", "maritalStatus", "patientCategory", "referredBy", "department", "consultantDoctor", "remarks"];
    const values = {};
    for (const field of allowed) if (body[field] !== undefined) values[field] = body[field] === "" ? null : body[field];
    if (values.firstName && !/^[A-Za-z][A-Za-z .'-]*$/.test(values.firstName.trim())) return NextResponse.json({ error: "First name can contain letters, spaces, apostrophe, dot, or hyphen only." }, { status: 400 });
    if (values.lastName && !/^[A-Za-z][A-Za-z .'-]*$/.test(values.lastName.trim())) return NextResponse.json({ error: "Last name can contain letters, spaces, apostrophe, dot, or hyphen only." }, { status: 400 });
    if (values.phone && !/^[6-9]\d{9}$/.test(String(values.phone).trim())) return NextResponse.json({ error: "Mobile number must be exactly 10 digits and start with 6, 7, 8, or 9." }, { status: 400 });
    if (values.emergencyContactPhone && !/^[6-9]\d{9}$/.test(String(values.emergencyContactPhone).trim())) return NextResponse.json({ error: "Emergency contact phone must be exactly 10 digits and start with 6, 7, 8, or 9." }, { status: 400 });
    if (values.nationalIdNumber && !/^\d{12}$/.test(String(values.nationalIdNumber).trim())) return NextResponse.json({ error: "Aadhaar / National ID must contain exactly 12 digits." }, { status: 400 });
    values.updatedAt = new Date();
    const [updated] = await db.update(patients).set(values).where(eq(patients.id, patientId)).returning();
    if (!updated) return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    await logAuditEvent({ userId: session.id, userEmail: session.email, userRole: session.roleSlug, action: "UPDATE", module: "PATIENT", resource: "PatientMaster", resourceId: updated.uhid, afterState: updated, reason: "Updated Patient 360 demographics" });
    return NextResponse.json({ success: true, patient: updated });
  } catch (err) {
    console.error("PATCH patient error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

