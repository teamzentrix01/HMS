import { NextResponse } from "next/server";
import { db, pool } from "@/db";
import {
  appointments,
  patients,
  departments,
  users,
  numberingRules,
  encounters,
} from "@/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";
import { eventBus } from "@/lib/events/event-bus";

export async function GET(request) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date"); // legacy single-day compatibility
    const startDateParam = searchParams.get("startDate") || dateParam;
    const endDateParam = searchParams.get("endDate") || dateParam;
    const doctorParam = searchParams.get("doctorId");
    const deptParam = searchParams.get("departmentId");
    const statusParam = searchParams.get("status");

    let query = db
      .select({
        id: appointments.id,
        appointmentNumber: appointments.appointmentNumber,
        patientId: appointments.patientId,
        departmentId: appointments.departmentId,
        doctorId: appointments.doctorId,
        appointmentDate: appointments.appointmentDate,
        appointmentTime: appointments.appointmentTime,
        visitType: appointments.visitType,
        status: appointments.status,
        tokenNumber: appointments.tokenNumber,
        chiefComplaint: appointments.chiefComplaint,
        notes: appointments.notes,
        visitPurpose: appointments.visitPurpose,
        symptoms: appointments.symptoms,
        referringDoctor: appointments.referringDoctor,
        patientType: appointments.patientType,
        payerCategory: appointments.payerCategory,
        paymentMode: appointments.paymentMode,
        estimatedAmount: appointments.estimatedAmount,
        discountAmount: appointments.discountAmount,
        triageLevel: appointments.triageLevel,
        specialInstructions: appointments.specialInstructions,
        checkedInAt: appointments.checkedInAt,
        encounterId: appointments.encounterId,
        opdNumber: encounters.encounterNumber,
        patientName: sql`${patients.firstName} || ' ' || ${patients.lastName}`,
        patientUhid: patients.uhid,
        patientPhone: patients.phone,
        patientGender: patients.gender,
        patientDob: patients.dateOfBirth,
        doctorName: sql`${users.firstName} || ' ' || ${users.lastName}`,
        departmentName: departments.name,
      })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .innerJoin(departments, eq(appointments.departmentId, departments.id))
      .innerJoin(users, eq(appointments.doctorId, users.id))
      .leftJoin(encounters, eq(appointments.encounterId, encounters.id))
      .orderBy(appointments.appointmentTime);

    const list = await query;

    if (list.length === 0) {
      const legacy = await getLegacyAppointments(pool, startDateParam, endDateParam);
      return NextResponse.json({ appointments: legacy });
    }

    let filtered = list;
    if (startDateParam) {
      filtered = filtered.filter((a) => a.appointmentDate >= startDateParam);
    }
    if (endDateParam) {
      filtered = filtered.filter((a) => a.appointmentDate <= endDateParam);
    }
    if (doctorParam) {
      filtered = filtered.filter((a) => a.doctorId === parseInt(doctorParam, 10));
    }
    if (deptParam) {
      filtered = filtered.filter((a) => a.departmentId === parseInt(deptParam, 10));
    }
    if (statusParam && statusParam !== "ALL") {
      filtered = filtered.filter((a) => a.status === statusParam);
    }

    return NextResponse.json({ appointments: filtered });
  } catch (err) {
    console.error("GET appointments error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

async function getLegacyAppointments(pool, startDateParam, endDateParam) {
  const [result, details, doctorRows, departmentRows, serviceRows] = await Promise.all([
    pool.query(
      "SELECT id, source_key, payload FROM his_opd_report_rows WHERE source_table = 'h_PtAppointmentReg' ORDER BY report_date DESC NULLS LAST, id DESC",
    ),
    pool.query(
      "SELECT payload FROM his_opd_report_rows WHERE source_table = 'h_PtAppointmentRegDet'",
    ),
    pool.query("SELECT legacy_id, name FROM opd_legacy_doctors"),
    pool.query("SELECT legacy_id, name FROM opd_legacy_departments"),
    pool.query("SELECT legacy_id, name, legacy_head_id FROM opd_legacy_services"),
  ]);
  const patientDetails = details.rows.map((row) => row.payload || {});
  const doctors = new Map(doctorRows.rows.map((row) => [String(row.legacy_id), row.name]));
  const departments = new Map(departmentRows.rows.map((row) => [String(row.legacy_id), row.name]));
  const services = new Map(serviceRows.rows.map((row) => [String(row.legacy_id), row]));
  const appointments = result.rows
    .map((row) => {
      const payload = row.payload || {};
      const appointmentDate = legacyValue(payload, ["appdate", "appointment_date", "date"]);
      const appointmentId = legacyValue(payload, [
        "ptappointmentreg_kid",
        "ptappointmentregid",
        "appointmentregid",
      ]);
      const patientId = legacyValue(payload, ["appptmastid", "ptmastid", "ptid"]);
      const matchingPatient = patientDetails.find(
        (item) =>
          String(
            legacyValue(item, [
              "ptappointmentregdet_ptappointmentregid",
              "ptappointmentregid",
              "appointmentregid",
            ]),
          ) === String(appointmentId),
      );
      const patient = matchingPatient || {};
      const name = legacyValue(patient, ["ptname", "patientname", "ename"]) || "Historical patient";
      const doctorId = legacyValue(payload, ["docid", "doctorid", "refdocid"]);
      const departmentId = legacyValue(payload, ["deptid", "departmentid"]);
      const serviceId = legacyValue(payload, ["sdtid", "serviceid"]);
      const service = services.get(String(serviceId));
      const shiftId = legacyValue(payload, ["docshiftdetid", "shiftid"]);
      return {
        id: row.id,
        appointmentNumber: row.source_key,
        patientId: patientId || null,
        departmentId,
        doctorId,
        appointmentDate: appointmentDate ? formatLegacyDate(appointmentDate) : null,
        appointmentTime: legacyValue(payload, ["time", "apptime", "appointmenttime"]) || "—",
        visitType: legacyValue(payload, ["type", "regtype"]) || "OPD",
        status: "HISTORICAL",
        tokenNumber: legacyValue(payload, ["token"]),
        chiefComplaint: null,
        patientName: name,
        patientUhid: legacyValue(patient, ["uhid", "regno", "ptno"]),
        patientPhone: legacyValue(patient, ["mobile", "mobno", "phone"]),
        patientGender: legacyValue(patient, ["gender", "sex"]),
        doctorName: doctors.get(String(doctorId)) || (shiftId ? `Doctor shift #${shiftId}` : null),
        departmentName:
          departments.get(String(departmentId)) ||
          service?.name ||
          (service?.legacy_head_id ? `Service head #${service.legacy_head_id}` : null),
        serviceName: service?.name || null,
      };
    })
    ;
  return appointments.filter((appointment) => {
    if (startDateParam && (!appointment.appointmentDate || appointment.appointmentDate < startDateParam)) return false;
    if (endDateParam && (!appointment.appointmentDate || appointment.appointmentDate > endDateParam)) return false;
    return true;
  });
}

function legacyValue(payload, parts) {
  const found = Object.entries(payload || {}).find(([key, value]) => {
    const normalized = key.toLowerCase();
    return value != null && value !== "" && parts.some((part) => normalized.includes(part));
  });
  return found?.[1] ?? null;
}

function formatLegacyDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toISOString().slice(0, 10);
}

export async function POST(request) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      patientId,
      departmentId,
      doctorId,
      appointmentDate,
      appointmentTime,
      visitType = "NEW",
      chiefComplaint,
      notes,
      visitPurpose,
      symptoms,
      referringDoctor,
      patientType = "NEW",
      payerCategory = "GENERAL",
      paymentMode = "CASH",
      estimatedAmount = "0",
      discountAmount = "0",
      triageLevel = "GREEN",
      specialInstructions,
    } = body;

    if (!patientId || !departmentId || !doctorId || !appointmentDate || !appointmentTime) {
      return NextResponse.json(
        { error: "Patient, Department, Doctor, Date, and Time slot are mandatory." },
        { status: 400 }
      );
    }

    // Check slot collision on doctor
    const existingSlot = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.doctorId, parseInt(doctorId, 10)),
          eq(appointments.appointmentDate, appointmentDate),
          eq(appointments.appointmentTime, appointmentTime),
          sql`${appointments.status} NOT IN ('CANCELLED', 'NO_SHOW')`
        )
      )
      .limit(1);

    if (existingSlot.length > 0) {
      return NextResponse.json(
        {
          error: `Doctor is already scheduled for slot ${appointmentTime} on ${appointmentDate}. Choose another time slot.`,
        },
        { status: 409 }
      );
    }

    // Generate appointment number
    const apptNum = `APT-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;

    const inserted = await db
      .insert(appointments)
      .values({
        appointmentNumber: apptNum,
        patientId: parseInt(patientId, 10),
        departmentId: parseInt(departmentId, 10),
        doctorId: parseInt(doctorId, 10),
        appointmentDate,
        appointmentTime,
        visitType,
        status: "SCHEDULED",
        chiefComplaint: chiefComplaint || null,
        notes: notes || null,
        visitPurpose: visitPurpose || null,
        symptoms: symptoms || null,
        referringDoctor: referringDoctor || null,
        patientType,
        payerCategory,
        paymentMode,
        estimatedAmount: estimatedAmount || "0",
        discountAmount: discountAmount || "0",
        triageLevel,
        specialInstructions: specialInstructions || null,
      })
      .returning();

    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "CREATE",
      module: "OPD",
      resource: "Appointment",
      resourceId: apptNum,
      afterState: inserted[0],
      reason: `Booked ${visitType} appointment for Patient ID ${patientId} on ${appointmentDate} ${appointmentTime}`,
    });

    await eventBus.emit("appointment.booked", {
      appointmentId: inserted[0].id,
      appointmentNumber: apptNum,
      patientId,
      doctorId,
      appointmentDate,
      appointmentTime,
    });

    return NextResponse.json({ success: true, appointment: inserted[0] });
  } catch (err) {
    console.error("POST appointment error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

