import { NextResponse } from "next/server";
import { db, pool } from "@/db";
import {
  patients,
  patientAllergies,
  patientConditions,
  numberingRules,
} from "@/db/schema";
import { ilike, or, eq, sql, count } from "drizzle-orm";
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
    const query = searchParams.get("q") || "";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(10, Number.parseInt(searchParams.get("limit") || "10", 10) || 10));
    const offset = (page - 1) * limit;

    const whereClause = query.trim()
      ? (() => {
      const pattern = `%${query.trim()}%`;
      return or(
        ilike(patients.uhid, pattern),
        ilike(patients.firstName, pattern),
        ilike(patients.lastName, pattern),
        ilike(patients.phone, pattern),
        ilike(patients.nationalIdNumber, pattern),
        sql`CONCAT(${patients.firstName}, ' ', ${patients.lastName}) ILIKE ${pattern}`
      );
    })()
      : undefined;

    // The directory is the MPI, so local HMS patients and imported HIS patients
    // must be visible together. Previously HIS rows were returned only when the
    // local table was empty, which made one restored patient hide the complete
    // HIS patient registry.
    const sourceQuery = query.trim() || null;
    const sourceLimit = Math.min(1000, offset + limit);
    const [localRows, localCount, sourceCount, sourceRows] = await Promise.all([
      db
        .select()
        .from(patients)
        .where(whereClause)
        .orderBy(sql`${patients.createdAt} DESC`, patients.id)
        .limit(sourceLimit),
      db.select({ total: count() }).from(patients).where(whereClause),
      pool.query(
        `SELECT COUNT(*)::int AS total FROM his_opd_report_rows WHERE source_table = 'h_ptmast' AND ($1::text IS NULL OR payload::text ILIKE '%' || $1::text || '%')`,
        [sourceQuery],
      ),
      pool.query(
        `SELECT id, source_key, payload, report_date FROM his_opd_report_rows WHERE source_table = 'h_ptmast' AND ($1::text IS NULL OR payload::text ILIKE '%' || $1::text || '%') ORDER BY report_date DESC NULLS LAST, id DESC LIMIT $2`,
        [sourceQuery, sourceLimit],
      ),
    ]);

    const localPatients = localRows.map((patient) => ({
      ...patient,
      sourceSystem: "HMS",
      isImported: false,
    }));
    const localUhids = new Set(
      localPatients.map((patient) => String(patient.uhid || "").toLowerCase()),
    );
    const importedPatients = sourceRows.rows
      .map((row) => normalizeHisPatient(row))
      .filter(
        (patient) =>
          !localUhids.has(String(patient.uhid || "").toLowerCase()),
      );
    const mergedPatients = [...localPatients, ...importedPatients]
      .sort((a, b) => {
        const left = new Date(a.createdAt || a.reportDate || 0).getTime();
        const right = new Date(b.createdAt || b.reportDate || 0).getTime();
        return right - left;
      })
      .slice(offset, offset + limit);
    const totalRecords =
      Number(localCount[0]?.total || 0) +
      Number(sourceCount.rows[0]?.total || 0) -
      (localPatients.length - new Set(localPatients.map((p) => p.uhid)).size);
    const totalPages = Math.ceil(totalRecords / limit);
    return NextResponse.json({
      patients: mergedPatients,
      pagination: {
        page,
        limit,
        totalRecords,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (err) {
    console.error("GET patients error:", err);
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
    uhid: sourceValue(payload, ["uhid", "regno", "patno", "ptno"]) || row.source_key,
    firstName: names.shift() || "Patient",
    lastName: names.join(" "),
    gender: sourceValue(payload, ["gender", "sex"]),
    bloodGroup: sourceValue(payload, ["blgrp", "bloodgroup"]),
    phone: sourceValue(payload, ["mobile", "mobno", "phone"]),
    emergencyContactName: sourceValue(payload, ["emergency", "guardian", "efname"]),
    status: sourceValue(payload, ["status", "flag"]) === "A" ? "Active" : "Imported",
    sourceId: sourceValue(payload, ["ptmast_kid", "pt_kid"]) || row.source_key,
    sourceSystem: "HIS",
    isImported: true,
    reportDate: row.report_date,
  };
}

export async function POST(request) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      dateOfBirth,
      gender,
      bloodGroup,
      phone,
      email,
      address,
      city = "Noida",
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation,
      nationalIdNumber,
      title, fatherHusbandName, motherName, anniversaryYear, anniversaryDate, religion,
      patientCategory, proName, referredBy, maritalStatus, department, consultantDoctor,
      houseNoStreet, areaColony, landmark, country, state, pincode, phoneNumber,
      registrationCharges, consultationCharges, discountPercent, discountAmount,
      netAmount, paidAmount, balanceAmount, patientType, complaint, remarks, tidNumber,
      paymentType, redirectTo, isNonOpd,
      allergies = [],
      conditions = [],
      checkDuplicatesOnly = false,
    } = body;

    if (!firstName || !lastName || !dateOfBirth || !gender || !phone) {
      return NextResponse.json(
        { error: "First Name, Last Name, Date of Birth, Gender, and Phone are mandatory." },
        { status: 400 }
      );
    }

    const namePattern = /^[A-Za-z][A-Za-z .'-]*$/;
    const namedFields = [
      ["First Name", firstName],
      ["Last Name", lastName],
      ["Father / Husband Name", fatherHusbandName],
      ["Mother Name", motherName],
      ["PRO Name", proName],
    ];
    const invalidName = namedFields.find(([, value]) => value && !namePattern.test(String(value).trim()));
    if (invalidName) {
      return NextResponse.json({ error: `${invalidName[0]} can contain letters, spaces, apostrophe, dot, or hyphen only.` }, { status: 400 });
    }
    if (!/^[6-9]\d{9}$/.test(String(phone).trim())) {
      return NextResponse.json({ error: "Mobile number must be exactly 10 digits and start with 6, 7, 8, or 9." }, { status: 400 });
    }
    if (emergencyContactPhone && !/^[6-9]\d{9}$/.test(String(emergencyContactPhone).trim())) {
      return NextResponse.json({ error: "Emergency contact phone must be exactly 10 digits and start with 6, 7, 8, or 9." }, { status: 400 });
    }
    if (phoneNumber && !/^[6-9]\d{9}$/.test(String(phoneNumber).trim())) {
      return NextResponse.json({ error: "Alternate phone must be exactly 10 digits and start with 6, 7, 8, or 9." }, { status: 400 });
    }
    if (nationalIdNumber && !/^\d{12}$/.test(String(nationalIdNumber).trim())) {
      return NextResponse.json({ error: "Aadhaar / National ID must contain exactly 12 digits." }, { status: 400 });
    }

    // 1. Duplicate Detection Check (Rule: Never create duplicate patient identities silently)
    const existingDuplicates = await db
      .select({
        id: patients.id,
        uhid: patients.uhid,
        firstName: patients.firstName,
        lastName: patients.lastName,
        phone: patients.phone,
        dateOfBirth: patients.dateOfBirth,
        nationalIdNumber: patients.nationalIdNumber,
      })
      .from(patients)
      .where(
        or(
          eq(patients.phone, phone.trim()),
          nationalIdNumber ? eq(patients.nationalIdNumber, nationalIdNumber.trim()) : sql`FALSE`,
          sql`LOWER(${patients.firstName}) = LOWER(${firstName.trim()}) AND LOWER(${patients.lastName}) = LOWER(${lastName.trim()}) AND ${patients.dateOfBirth} = ${dateOfBirth}`
        )
      );

    if (checkDuplicatesOnly) {
      return NextResponse.json({ duplicates: existingDuplicates });
    }

    if (existingDuplicates.length > 0 && !body.forceCreate) {
      return NextResponse.json(
        {
          duplicateWarning: true,
          message:
            "Potential duplicate patient identity detected! Review existing records to prevent fractured medical history.",
          duplicates: existingDuplicates,
        },
        { status: 409 }
      );
    }

    // 2. Generate Next UHID Atomically
    const ruleRes = await db
      .select()
      .from(numberingRules)
      .where(eq(numberingRules.entityType, "UHID"))
      .limit(1);

    let nextSequence = 1;
    let formatTemplate = "JGY-{YYYY}-{SEQ}";
    let padLength = 5;

    if (ruleRes.length > 0) {
      nextSequence = ruleRes[0].currentSequence + 1;
      formatTemplate = ruleRes[0].formatTemplate;
      padLength = ruleRes[0].padLength;

      await db
        .update(numberingRules)
        .set({ currentSequence: nextSequence, updatedAt: new Date() })
        .where(eq(numberingRules.entityType, "UHID"));
    }

    const year = new Date().getFullYear();
    const seqStr = String(nextSequence).padStart(padLength, "0");
    const uhid = formatTemplate.replace("{YYYY}", year).replace("{SEQ}", seqStr);

    // 3. Insert Patient
    const insertedPatient = await db
      .insert(patients)
      .values({
        uhid,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        dateOfBirth,
        gender,
        bloodGroup: bloodGroup || null,
        phone: phone.trim(),
        email: email ? email.trim() : null,
        address: address || null,
        city,
        emergencyContactName: emergencyContactName || null,
        emergencyContactPhone: emergencyContactPhone || null,
        emergencyContactRelation: emergencyContactRelation || null,
        nationalIdNumber: nationalIdNumber ? nationalIdNumber.trim() : null,
        title: title || null,
        fatherHusbandName: fatherHusbandName || null,
        motherName: motherName || null,
        anniversaryYear: anniversaryYear || null,
        anniversaryDate: anniversaryDate || null,
        religion: religion || null,
        patientCategory: patientCategory || "GENERAL",
        proName: proName || null,
        referredBy: referredBy || null,
        maritalStatus: maritalStatus || null,
        department: department || null,
        consultantDoctor: consultantDoctor || null,
        houseNoStreet: houseNoStreet || null,
        areaColony: areaColony || null,
        landmark: landmark || null,
        country: country || "INDIA",
        state: state || "Uttar Pradesh",
        pincode: pincode || null,
        phoneNumber: phoneNumber || null,
        registrationCharges: registrationCharges || "0",
        consultationCharges: consultationCharges || "0",
        discountPercent: discountPercent || "0",
        discountAmount: discountAmount || "0",
        netAmount: netAmount || "0",
        paidAmount: paidAmount || "0",
        balanceAmount: balanceAmount || "0",
        patientType: patientType || null,
        complaint: complaint || null,
        remarks: remarks || null,
        tidNumber: tidNumber || null,
        paymentType: paymentType || "CASH",
        redirectTo: redirectTo || "NONE",
        isNonOpd: Boolean(isNonOpd),
        status: "ACTIVE",
      })
      .returning();

    const newPatient = insertedPatient[0];

    // 4. Insert Initial Allergies if provided
    if (allergies.length > 0) {
      for (const al of allergies) {
        if (al.allergen) {
          await db.insert(patientAllergies).values({
            patientId: newPatient.id,
            allergen: al.allergen,
            severity: al.severity || "MODERATE",
            reaction: al.reaction || null,
          });
        }
      }
    }

    // 5. Insert Initial Chronic Conditions if provided
    if (conditions.length > 0) {
      for (const cond of conditions) {
        if (cond.name) {
          await db.insert(patientConditions).values({
            patientId: newPatient.id,
            conditionName: cond.name,
            icdCode: cond.icdCode || null,
            status: "ACTIVE",
          });
        }
      }
    }

    // 6. Audit Logging
    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "CREATE",
      module: "PATIENT",
      resource: "PatientMaster",
      resourceId: uhid,
      afterState: newPatient,
      reason: `Registered new hospital patient ${firstName} ${lastName} with UHID ${uhid}`,
    });

    // 7. Event Dispatching
    await eventBus.emit("patient.registered", {
      patientId: newPatient.id,
      uhid: newPatient.uhid,
      name: `${firstName} ${lastName}`,
      phone: newPatient.phone,
    });

    return NextResponse.json({
      success: true,
      patient: newPatient,
    });
  } catch (err) {
    console.error("POST patient error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

