import { NextResponse } from "next/server";
import { db, pool } from "@/db/index.js";
import {
  ipdAdmissions,
  patients,
  encounters,
  wards,
  beds,
  users,
  departments,
  tasks,
  notifications,
  auditLogs,
  numberingRules,
  ipdPackages,
  ipdPackageServices,
  ipdServicePostingRules,
  ipdBills,
  ipdBillItems,
  ipdReceipts,
  services,
} from "@/db/schema/index.js";
import { eq, desc, and, sql } from "drizzle-orm";
import { getSession } from "@/lib/auth/session.js";

// GET: List all inpatient admissions and active bed census
export async function GET(request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const wardId = searchParams.get("wardId");
    const status = searchParams.get("status") || "ADMITTED";
    const report = searchParams.get("report");
    const billingAdmissionId = searchParams.get("billingAdmissionId");
    if (billingAdmissionId) {
      const bills = await db
        .select()
        .from(ipdBills)
        .where(eq(ipdBills.admissionId, Number(billingAdmissionId)))
        .orderBy(desc(ipdBills.createdAt));
      const rows = await Promise.all(
        bills.map(async (bill) => ({
          ...bill,
          items: await db
            .select()
            .from(ipdBillItems)
            .where(eq(ipdBillItems.billId, bill.id)),
          receipts: await db
            .select()
            .from(ipdReceipts)
            .where(eq(ipdReceipts.billId, bill.id))
            .orderBy(desc(ipdReceipts.receivedAt)),
        })),
      );
      return NextResponse.json({ success: true, bills: rows });
    }
    if (report) {
      const reportSources = {
        "admission-register": "h_addh",
        "admission-details": "h_AddhDet",
        "ward-census": "h_ward",
        "bed-allocation": "h_IPDBedAllocation",
        "transfer-register": "h_CaseTransfer",
        "discharge-register": "h_PtdischargeAdv",
        "discharge-summary": "h_PtDischargeData",
        "discharge-reasons": "h_dischargereason",
        "ipd-billing": "h_TrmipdBill",
        "ipd-receipts": "h_ipdrecpt",
        "ipd-tariffs": "h_tarif1",
        "patient-file": "h_IpdPtFileRec",
      };
      const sourceTable = reportSources[report];
      if (!sourceTable)
        return NextResponse.json(
          { error: "Unknown IPD report" },
          { status: 400 },
        );
      const page = Math.max(Number(searchParams.get("page") || 1), 1);
      const pageSize = Math.min(
        Math.max(Number(searchParams.get("pageSize") || 25), 1),
        100,
      );
      const exportAll = searchParams.get("export") === "1";
      const effectivePageSize = exportAll ? 10000 : pageSize;
      const offset = (page - 1) * pageSize;
      const query = searchParams.get("q")?.trim() || null;
      const from = searchParams.get("from") || null;
      const to = searchParams.get("to") || null;
      const filterSql =
        "source_table = $1 AND ($4::text IS NULL OR payload::text ILIKE '%' || $4::text || '%') AND ($5::date IS NULL OR report_date >= $5::date) AND ($6::date IS NULL OR report_date < ($6::date + INTERVAL '1 day'))";
      const [result, count] = await Promise.all([
        pool.query(
          `SELECT id, source_table, source_key, report_date, payload FROM his_ipd_report_rows WHERE ${filterSql} ORDER BY report_date DESC NULLS LAST, id DESC LIMIT $2 OFFSET $3`,
          [
            sourceTable,
            effectivePageSize,
            exportAll ? 0 : offset,
            query,
            from,
            to,
          ],
        ),
        pool.query(
          `SELECT COUNT(*)::int AS total FROM his_ipd_report_rows WHERE ${filterSql}`,
          [sourceTable, effectivePageSize, offset, query, from, to],
        ),
      ]);
      return NextResponse.json({
        success: true,
        report,
        sourceTable,
        rows: result.rows,
        pagination: { page, pageSize, total: count.rows[0]?.total || 0 },
      });
    }
    const master = searchParams.get("master");
    if (master === "packages") {
      const packages = await db
        .select()
        .from(ipdPackages)
        .orderBy(desc(ipdPackages.updatedAt));
      const links = await db
        .select({
          id: ipdPackageServices.id,
          packageId: ipdPackageServices.packageId,
          serviceId: ipdPackageServices.serviceId,
          serviceName: services.name,
          quantity: ipdPackageServices.quantity,
          postingMode: ipdPackageServices.postingMode,
          isActive: ipdPackageServices.isActive,
        })
        .from(ipdPackageServices)
        .leftJoin(services, eq(ipdPackageServices.serviceId, services.id));
      return NextResponse.json({
        success: true,
        packages,
        services: await db
          .select()
          .from(services)
          .where(eq(services.isActive, true)),
        packageServices: links,
      });
    }
    if (master === "posting-rules") {
      const rules = await db
        .select({
          id: ipdServicePostingRules.id,
          serviceId: ipdServicePostingRules.serviceId,
          serviceName: services.name,
          eventType: ipdServicePostingRules.eventType,
          wardId: ipdServicePostingRules.wardId,
          packageId: ipdServicePostingRules.packageId,
          quantity: ipdServicePostingRules.quantity,
          isActive: ipdServicePostingRules.isActive,
        })
        .from(ipdServicePostingRules)
        .leftJoin(services, eq(ipdServicePostingRules.serviceId, services.id))
        .orderBy(desc(ipdServicePostingRules.id));
      return NextResponse.json({ success: true, rules });
    }

    const admissions = await db
      .select({
        id: ipdAdmissions.id,
        admissionNumber: ipdAdmissions.admissionNumber,
        patientId: ipdAdmissions.patientId,
        patientName: sql`concat(${patients.firstName}, ' ', ${patients.lastName})`,
        patientUhid: patients.uhid,
        patientGender: patients.gender,
        patientDob: patients.dateOfBirth,
        patientPhone: patients.phone,
        bloodGroup: patients.bloodGroup,
        encounterId: ipdAdmissions.encounterId,
        sourceEncounterId: ipdAdmissions.sourceEncounterId,
        sourceOpdNumber: sql`(SELECT encounter_number FROM encounters WHERE id = ${ipdAdmissions.sourceEncounterId})`,
        admissionSource: ipdAdmissions.admissionSource,
        admittingDoctorId: ipdAdmissions.admittingDoctorId,
        admittingDoctorName: sql`concat(admit_doc.first_name, ' ', admit_doc.last_name)`,
        primaryConsultantId: ipdAdmissions.primaryConsultantId,
        primaryConsultantName: sql`concat(prim_doc.first_name, ' ', prim_doc.last_name)`,
        departmentId: ipdAdmissions.departmentId,
        departmentName: departments.name,
        wardId: ipdAdmissions.wardId,
        wardName: wards.name,
        wardCode: wards.code,
        bedId: ipdAdmissions.bedId,
        bedNumber: beds.bedNumber,
        provisionalDiagnosis: ipdAdmissions.provisionalDiagnosis,
        plannedProcedures: ipdAdmissions.plannedProcedures,
        dietType: ipdAdmissions.dietType,
        status: ipdAdmissions.status,
        admissionDate: ipdAdmissions.admissionDate,
        dischargeDate: ipdAdmissions.dischargeDate,
        dischargeType: ipdAdmissions.dischargeType,
      })
      .from(ipdAdmissions)
      .innerJoin(patients, eq(ipdAdmissions.patientId, patients.id))
      .innerJoin(wards, eq(ipdAdmissions.wardId, wards.id))
      .innerJoin(beds, eq(ipdAdmissions.bedId, beds.id))
      .innerJoin(departments, eq(ipdAdmissions.departmentId, departments.id))
      .innerJoin(users, eq(ipdAdmissions.admittingDoctorId, users.id))
      .leftJoin(
        sql`users AS admit_doc`,
        sql`admit_doc.id = ${ipdAdmissions.admittingDoctorId}`,
      )
      .leftJoin(
        sql`users AS prim_doc`,
        sql`prim_doc.id = ${ipdAdmissions.primaryConsultantId}`,
      )
      .where(
        and(
          status !== "ALL" ? eq(ipdAdmissions.status, status) : undefined,
          wardId ? eq(ipdAdmissions.wardId, parseInt(wardId)) : undefined,
        ),
      )
      .orderBy(desc(ipdAdmissions.admissionDate));

    // Calculate length of stay for each admission
    const enriched = admissions.map((adm) => {
      const now = new Date();
      const admDate = new Date(adm.admissionDate);
      const diffMs = now - admDate;
      const daysOfStay = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      return {
        ...adm,
        daysOfStay,
      };
    });

    if (enriched.length === 0) {
      const legacy = await getLegacyIpdAdmissions(pool, status);
      return NextResponse.json({
        success: true,
        admissions: legacy,
        source: "HIS_SQLSERVER",
      });
    }

    return NextResponse.json({ success: true, admissions: enriched });
  } catch (error) {
    console.error("Failed to fetch IPD admissions:", error);
    return NextResponse.json(
      { error: "Internal server error", details: error.message },
      { status: 500 },
    );
  }
}

async function getLegacyIpdAdmissions(pool, status) {
  const [
    admissionRows,
    patientRows,
    wardRows,
    bedRows,
    dischargeRows,
    doctorRows,
  ] = await Promise.all([
    pool.query(
      "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_addh' ORDER BY report_date DESC NULLS LAST, id DESC",
    ),
    pool.query(
      "SELECT payload FROM his_opd_report_rows WHERE source_table = 'h_ptmast'",
    ),
    pool.query(
      "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_ward'",
    ),
    pool.query(
      "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_bed'",
    ),
    pool.query(
      "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_PtDischargeData'",
    ),
    pool.query("SELECT legacy_id, name FROM opd_legacy_doctors"),
  ]);
  const value = (row, names) => {
    const entry = Object.entries(row || {}).find(
      ([key, item]) =>
        item != null &&
        item !== "" &&
        names.some((name) => key.toLowerCase().includes(name)),
    );
    return entry?.[1] ?? null;
  };
  const patientsById = new Map(
    patientRows.rows.map(({ payload }) => [
      String(value(payload, ["ptmast_kid"])),
      payload,
    ]),
  );
  const wardsById = new Map(
    wardRows.rows.map(({ payload }) => [
      String(value(payload, ["ward_kid"])),
      payload,
    ]),
  );
  const bedsById = new Map(
    bedRows.rows.map(({ payload }) => [
      String(value(payload, ["bed_kid"])),
      payload,
    ]),
  );
  const dischargeByAdmission = new Map(
    dischargeRows.rows.map(({ payload }) => [
      String(value(payload, ["ptdischargedata_addhid"])),
      payload,
    ]),
  );
  const doctorsById = new Map(
    doctorRows.rows.map((row) => [String(row.legacy_id), row.name]),
  );
  return admissionRows.rows
    .map(({ payload }) => {
      const addhId = value(payload, ["addh_kid"]);
      const patient =
        patientsById.get(String(value(payload, ["addh_ptmastid"]))) || {};
      const bed = bedsById.get(String(value(payload, ["addh_bedid"]))) || {};
      const ward = wardsById.get(String(value(bed, ["bed_wardid"]))) || {};
      const discharge = dischargeByAdmission.get(String(addhId)) || {};
      const dischargeDate = value(payload, ["addh_dhdt"]);
      const recordStatus = dischargeDate ? "DISCHARGED" : "ADMITTED";
      if (status !== "ALL" && status !== recordStatus) return null;
      const consultantId = value(payload, ["addh_consdocid"]);
      return {
        id: `his-ipd-${addhId}`,
        admissionNumber: value(payload, ["addh_ipdno"]) || `HIS-IPD-${addhId}`,
        patientId: value(payload, ["addh_ptmastid"]),
        patientName: String(
          value(patient, ["ptmast_ename"]) || "Historical patient",
        ).trim(),
        patientUhid: value(patient, ["ptmast_regno"]),
        patientGender: value(patient, ["ptmast_sex"]),
        patientDob: value(patient, ["ptmast_dob"]),
        patientPhone: value(patient, ["ptmast_mobno"]),
        admissionSource: "HIS_SQLSERVER",
        admittingDoctorId: value(payload, ["addh_refbyid"]),
        admittingDoctorName:
          doctorsById.get(String(value(payload, ["addh_refbyid"]))) || null,
        primaryConsultantId: consultantId,
        primaryConsultantName: doctorsById.get(String(consultantId)) || null,
        departmentId: value(patient, ["ptmast_deptid"]),
        departmentName: null,
        wardId: value(bed, ["bed_wardid"]),
        wardName: value(ward, ["ward_ename"]),
        wardCode: value(ward, ["ward_kid"]),
        bedId: value(payload, ["addh_bedid"]),
        bedNumber: value(bed, ["bed_bedno"]),
        provisionalDiagnosis:
          value(discharge, ["ptdischargedata_prodiag"]) ||
          "Imported HIS admission",
        plannedProcedures: null,
        dietType: value(discharge, ["diet"]),
        status: recordStatus,
        admissionDate: value(payload, ["addh_addt", "addh_idate"]),
        dischargeDate,
        dischargeType: value(payload, ["addh_dischargetypeid"]),
        daysOfStay: 0,
        sourceReadOnly: true,
      };
    })
    .filter(Boolean);
}

// POST: Execute New Inpatient Admission
export async function POST(request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const isAdmin = ["super_admin", "hospital_admin"].includes(
      session.roleSlug,
    );
    if (body.master && !isAdmin) {
      return NextResponse.json(
        { error: "Only hospital administrators can change IPD masters." },
        { status: 403 },
      );
    }
    if (body.action === "materialize-his") {
      const hisId = String(body.hisAdmissionId || "").replace(/^his-ipd-/, "");
      if (!hisId)
        return NextResponse.json(
          { error: "HIS admission ID is required." },
          { status: 400 },
        );
      const value = (row, names) =>
        Object.entries(row || {}).find(
          ([key, item]) =>
            item != null &&
            item !== "" &&
            names.some((name) => key.toLowerCase().includes(name)),
        )?.[1] ?? null;
      const sourceRows = await pool.query(
        "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_addh' AND (source_key = $1 OR payload::text ILIKE $2) LIMIT 1",
        [hisId, `%${hisId}%`],
      );
      const sourcePayload = sourceRows.rows[0]?.payload;
      if (!sourcePayload)
        return NextResponse.json(
          { error: "HIS admission source row was not found." },
          { status: 404 },
        );
      const legacyPatientId = value(sourcePayload, ["addh_ptmastid"]);
      const patientRows = await pool.query(
        "SELECT payload FROM his_opd_report_rows WHERE source_table = 'h_ptmast' AND payload::text ILIKE $1 LIMIT 1",
        [`%${legacyPatientId}%`],
      );
      const patientPayload = patientRows.rows[0]?.payload || {};
      const patientName = String(
        value(patientPayload, ["ptmast_ename", "ptmast_name"]) ||
          "Imported patient",
      )
        .trim()
        .split(/\s+/);
      const firstName = patientName.shift() || "Imported";
      const lastName = patientName.join(" ") || "Patient";
      const sourceUhid = String(
        value(patientPayload, ["ptmast_regno", "ptmast_uhid"]) ||
          `HIS-${legacyPatientId || hisId}`,
      ).trim();
      const sourcePhone = String(
        value(patientPayload, ["ptmast_mobno", "ptmast_mobile"]) ||
          "0000000000",
      ).trim();
      const genderValue = String(
        value(patientPayload, ["ptmast_sex", "gender"]) || "OTHER",
      ).toUpperCase();
      const gender = ["MALE", "M", "FEMALE", "F", "OTHER"].includes(genderValue)
        ? genderValue === "M"
          ? "MALE"
          : genderValue === "F"
            ? "FEMALE"
            : genderValue
        : "OTHER";
      const dobValue = value(patientPayload, ["ptmast_dob", "dateofbirth"]);
      const dateOfBirth =
        dobValue && /^\d{4}-\d{2}-\d{2}/.test(String(dobValue))
          ? String(dobValue).slice(0, 10)
          : "1900-01-01";
      const [existingPatient] = await db
        .select()
        .from(patients)
        .where(eq(patients.uhid, sourceUhid))
        .limit(1);
      const patient =
        existingPatient ||
        (
          await db
            .insert(patients)
            .values({
              uhid: sourceUhid,
              firstName,
              lastName,
              dateOfBirth,
              gender,
              phone: sourcePhone,
              address: String(
                value(patientPayload, ["ptmast_add1", "ptmast_address"]) ||
                  "Imported from HIS",
              ),
              city: String(
                value(patientPayload, ["ptmast_city", "city"]) || "",
              ),
              emergencyContactName:
                String(
                  value(patientPayload, ["ptmast_ecn", "emergency"]) || "",
                ) || null,
              status: "ACTIVE",
            })
            .returning()
        )[0];
      const [department] = await db.select().from(departments).limit(1);
      if (!department)
        return NextResponse.json(
          {
            error:
              "Create at least one HMS department before restoring HIS admissions.",
          },
          { status: 400 },
        );
      const [localWard] = await db
        .select()
        .from(wards)
        .where(
          eq(
            wards.code,
            `HIS-${value(sourcePayload, ["addh_wardid"]) || "WARD"}`,
          ),
        )
        .limit(1);
      const ward =
        localWard ||
        (
          await db
            .insert(wards)
            .values({
              name: "HIS Imported Ward",
              code: `HIS-${value(sourcePayload, ["addh_wardid"]) || hisId}`,
              type: "GENERAL",
              floor: "Imported",
              totalBeds: 1,
            })
            .returning()
        )[0];
      const bedNumber = String(
        value(sourcePayload, ["addh_bedid", "addh_bedno"]) || `HIS-${hisId}`,
      );
      const [localBed] = await db
        .select()
        .from(beds)
        .where(and(eq(beds.wardId, ward.id), eq(beds.bedNumber, bedNumber)))
        .limit(1);
      const bed =
        localBed ||
        (
          await db
            .insert(beds)
            .values({
              wardId: ward.id,
              bedNumber,
              type: "STANDARD",
              status: "AVAILABLE",
              dailyCharge: "0",
            })
            .returning()
        )[0];
      const [existingAdmission] = await db
        .select()
        .from(ipdAdmissions)
        .where(eq(ipdAdmissions.admissionNumber, `HIS-${hisId}`))
        .limit(1);
      if (existingAdmission)
        return NextResponse.json({
          success: true,
          admission: existingAdmission,
          alreadyMaterialized: true,
        });
      const [encounter] = await db
        .insert(encounters)
        .values({
          encounterNumber: `ENC-HIS-${hisId}`,
          patientId: patient.id,
          encounterType: "IPD",
          departmentId: department.id,
          doctorId: session.id,
          status: "ADMITTED",
          chiefComplaint: "Imported HIS admission",
        })
        .returning();
      const [admission] = await db
        .insert(ipdAdmissions)
        .values({
          admissionNumber: `HIS-${hisId}`,
          patientId: patient.id,
          sourceEncounterId: null,
          encounterId: encounter.id,
          admissionSource: "HIS_MATERIALIZED",
          admittingDoctorId: session.id,
          primaryConsultantId: session.id,
          departmentId: department.id,
          wardId: ward.id,
          bedId: bed.id,
          provisionalDiagnosis: "Imported HIS admission",
          admissionDate: value(sourcePayload, ["addh_addt", "addh_idate"])
            ? new Date(value(sourcePayload, ["addh_addt", "addh_idate"]))
            : new Date(),
          status: "ADMITTED",
        })
        .returning();
      await db
        .update(beds)
        .set({
          status: "OCCUPIED",
          currentPatientId: patient.id,
          currentEncounterId: encounter.id,
          updatedAt: new Date(),
        })
        .where(eq(beds.id, bed.id));
      return NextResponse.json(
        {
          success: true,
          admission,
          patient,
          message: "HIS admission restored into editable HMS workflow.",
        },
        { status: 201 },
      );
    }
    if (body.billingAction) {
      if (
        !["super_admin", "hospital_admin", "cashier", "receptionist"].includes(
          session.roleSlug,
        )
      )
        return NextResponse.json(
          { error: "Billing permission required." },
          { status: 403 },
        );
      const money = (value) => Math.round(Number(value || 0) * 100) / 100;
      if (body.billingAction === "create-bill") {
        const [bill] = await db
          .insert(ipdBills)
          .values({
            billNumber: `IPD-${Date.now()}`,
            admissionId: Number(body.admissionId),
            patientId: Number(body.patientId),
            createdById: session.id,
          })
          .returning();
        return NextResponse.json({ success: true, bill }, { status: 201 });
      }
      if (body.billingAction === "add-item") {
        if (
          !body.billId ||
          !body.description ||
          Number(body.quantity) <= 0 ||
          Number(body.unitPrice) < 0
        )
          return NextResponse.json(
            {
              error:
                "Bill, description, quantity and valid price are required.",
            },
            { status: 400 },
          );
        const [bill] = await db
          .select()
          .from(ipdBills)
          .where(eq(ipdBills.id, Number(body.billId)));
        if (!bill || bill.status === "PAID")
          return NextResponse.json(
            { error: "Bill is not editable." },
            { status: 400 },
          );
        const quantity = money(body.quantity);
        const unitPrice = money(body.unitPrice);
        const amount = money(quantity * unitPrice);
        const [item] = await db
          .insert(ipdBillItems)
          .values({
            billId: Number(body.billId),
            serviceId: body.serviceId ? Number(body.serviceId) : null,
            description: body.description.trim(),
            quantity: String(quantity),
            unitPrice: String(unitPrice),
            amount: String(amount),
            source: body.source || "MANUAL",
          })
          .returning();
        const items = await db
          .select()
          .from(ipdBillItems)
          .where(eq(ipdBillItems.billId, Number(body.billId)));
        const subtotal = money(
          items.reduce((sum, row) => sum + Number(row.amount), 0),
        );
        const total = money(
          Math.max(
            0,
            subtotal - Number(bill.discount || 0) + Number(bill.tax || 0),
          ),
        );
        const due = money(total - Number(bill.paid || 0));
        await db
          .update(ipdBills)
          .set({
            subtotal: String(subtotal),
            total: String(total),
            due: String(Math.max(0, due)),
            updatedAt: new Date(),
          })
          .where(eq(ipdBills.id, Number(body.billId)));
        return NextResponse.json({ success: true, item, subtotal, total, due });
      }
      if (body.billingAction === "receipt") {
        const amount = money(body.amount);
        if (!body.billId || amount <= 0 || !body.paymentMode)
          return NextResponse.json(
            { error: "Bill, positive amount and payment mode are required." },
            { status: 400 },
          );
        const [bill] = await db
          .select()
          .from(ipdBills)
          .where(eq(ipdBills.id, Number(body.billId)));
        if (!bill || amount > Number(bill.due))
          return NextResponse.json(
            { error: "Receipt cannot exceed outstanding due." },
            { status: 400 },
          );
        const [receipt] = await db
          .insert(ipdReceipts)
          .values({
            receiptNumber: `RCPT-${Date.now()}`,
            billId: Number(body.billId),
            amount: String(amount),
            paymentMode: body.paymentMode,
            reference: body.reference || null,
            receivedById: session.id,
          })
          .returning();
        const paid = money(Number(bill.paid) + amount);
        const due = money(Number(bill.total) - paid);
        await db
          .update(ipdBills)
          .set({
            paid: String(paid),
            due: String(Math.max(0, due)),
            status: due <= 0 ? "PAID" : "OPEN",
            updatedAt: new Date(),
          })
          .where(eq(ipdBills.id, Number(body.billId)));
        return NextResponse.json({
          success: true,
          receipt,
          paid,
          due: Math.max(0, due),
        });
      }
      return NextResponse.json(
        { error: "Unsupported billing action." },
        { status: 400 },
      );
    }
    if (body.master === "packages") {
      if (body.action === "delete") {
        await db.delete(ipdPackages).where(eq(ipdPackages.id, Number(body.id)));
        return NextResponse.json({ success: true });
      }
      if (!body.name || !body.code)
        return NextResponse.json(
          { error: "Package name and code are required" },
          { status: 400 },
        );
      const values = {
        name: body.name.trim(),
        code: body.code.trim().toUpperCase(),
        description: body.description || null,
        packageType: body.packageType || "IPD",
        basePrice: String(body.basePrice || 0),
        durationDays: Number(body.durationDays || 1),
        isActive: body.isActive !== false,
        updatedAt: new Date(),
      };
      const result =
        body.action === "update"
          ? await db
              .update(ipdPackages)
              .set(values)
              .where(eq(ipdPackages.id, Number(body.id)))
              .returning()
          : await db.insert(ipdPackages).values(values).returning();
      return NextResponse.json({ success: true, package: result[0] });
    }
    if (body.master === "package-services") {
      if (body.action === "delete") {
        await db
          .delete(ipdPackageServices)
          .where(eq(ipdPackageServices.id, Number(body.id)));
        return NextResponse.json({ success: true });
      }
      if (!body.packageId || !body.serviceId)
        return NextResponse.json(
          { error: "Package and service are required" },
          { status: 400 },
        );
      const result = await db
        .insert(ipdPackageServices)
        .values({
          packageId: Number(body.packageId),
          serviceId: Number(body.serviceId),
          quantity: String(body.quantity || 1),
          postingMode: body.postingMode || "ON_ADMISSION",
        })
        .returning();
      return NextResponse.json({ success: true, packageService: result[0] });
    }
    if (body.master === "posting-rules") {
      if (body.action === "delete") {
        await db
          .delete(ipdServicePostingRules)
          .where(eq(ipdServicePostingRules.id, Number(body.id)));
        return NextResponse.json({ success: true });
      }
      if (!body.serviceId || !body.eventType)
        return NextResponse.json(
          { error: "Service and event type are required" },
          { status: 400 },
        );
      const result = await db
        .insert(ipdServicePostingRules)
        .values({
          serviceId: Number(body.serviceId),
          eventType: body.eventType,
          wardId: body.wardId ? Number(body.wardId) : null,
          packageId: body.packageId ? Number(body.packageId) : null,
          quantity: String(body.quantity || 1),
        })
        .returning();
      return NextResponse.json({ success: true, rule: result[0] });
    }
    const {
      patientId,
      departmentId,
      admittingDoctorId,
      primaryConsultantId,
      wardId,
      bedId,
      admissionSource = "OPD_REFERRAL",
      provisionalDiagnosis,
      plannedProcedures,
      dietType = "NORMAL",
      chiefComplaint,
      sourceEncounterId,
      sourceOpdNumber,
      patientUhid,
    } = body;

    let resolvedPatientId = patientId ? parseInt(patientId, 10) : null;
    if (!resolvedPatientId && patientUhid) {
      const [patientByUhid] = await db
        .select({ id: patients.id })
        .from(patients)
        .where(eq(patients.uhid, patientUhid.trim()));
      resolvedPatientId = patientByUhid?.id || null;
    }

    if (
      !resolvedPatientId ||
      !departmentId ||
      !wardId ||
      !bedId ||
      !provisionalDiagnosis
    ) {
      return NextResponse.json(
        {
          error:
            "A valid patient UHID, departmentId, wardId, bedId, and provisionalDiagnosis are required",
        },
        { status: 400 },
      );
    }

    let sourceOpdEncounter = null;
    if (sourceEncounterId || sourceOpdNumber) {
      [sourceOpdEncounter] = await db
        .select()
        .from(encounters)
        .where(
          sourceOpdNumber
            ? eq(encounters.encounterNumber, sourceOpdNumber.trim())
            : eq(encounters.id, parseInt(sourceEncounterId, 10)),
        )
        .limit(1);
      if (
        !sourceOpdEncounter ||
        sourceOpdEncounter.patientId !== resolvedPatientId ||
        sourceOpdEncounter.encounterType !== "OPD"
      ) {
        return NextResponse.json(
          { error: "Source OPD visit does not belong to this patient." },
          { status: 400 },
        );
      }
    } else if (admissionSource === "OPD_REFERRAL") {
      return NextResponse.json(
        {
          error:
            "Select the originating OPD visit for an OPD referral admission.",
        },
        { status: 400 },
      );
    }

    // 1. Verify Bed is currently AVAILABLE
    const [bed] = await db.select().from(beds).where(eq(beds.id, bedId));
    if (!bed) {
      return NextResponse.json({ error: "Bed not found" }, { status: 404 });
    }
    if (bed.status === "OCCUPIED") {
      return NextResponse.json(
        { error: "Bed is already occupied by another patient" },
        { status: 400 },
      );
    }

    // 2. Generate Admission Number: IPD-YYYY-XXXXX
    const year = new Date().getFullYear();
    const ruleRes = await db
      .select()
      .from(numberingRules)
      .where(eq(numberingRules.entityType, "ADMISSION"));

    let seq = 101;
    if (ruleRes.length > 0) {
      seq = ruleRes[0].currentSequence + 1;
      await db
        .update(numberingRules)
        .set({ currentSequence: seq, updatedAt: new Date() })
        .where(eq(numberingRules.entityType, "ADMISSION"));
    }

    const padLen = ruleRes[0]?.padLength || 5;
    const admissionNumber = `IPD-${year}-${seq.toString().padStart(padLen, "0")}`;

    // 3. Create Inpatient Encounter
    const encYear = new Date().getFullYear();
    const encounterNumber = `ENC-IPD-${encYear}-${Date.now().toString().slice(-5)}`;

    const [encounter] = await db
      .insert(encounters)
      .values({
        encounterNumber,
        patientId: resolvedPatientId,
        encounterType: "IPD",
        departmentId,
        doctorId: primaryConsultantId || admittingDoctorId || session.id,
        status: "ADMITTED",
        chiefComplaint: chiefComplaint || provisionalDiagnosis,
      })
      .returning();

    // 4. Create Inpatient Admission record
    const [admission] = await db
      .insert(ipdAdmissions)
      .values({
        admissionNumber,
        patientId: resolvedPatientId,
        encounterId: encounter.id,
        sourceEncounterId: sourceOpdEncounter?.id || null,
        admissionSource,
        admittingDoctorId: admittingDoctorId || session.id,
        primaryConsultantId:
          primaryConsultantId || admittingDoctorId || session.id,
        departmentId,
        wardId,
        bedId,
        provisionalDiagnosis,
        plannedProcedures,
        dietType,
        status: "ADMITTED",
        admissionDate: new Date(),
      })
      .returning();

    // 5. Lock Bed to OCCUPIED
    await db
      .update(beds)
      .set({
        status: "OCCUPIED",
        currentPatientId: patientId,
        currentEncounterId: encounter.id,
        updatedAt: new Date(),
      })
      .where(eq(beds.id, bedId));

    // 6. Create Ward Nursing Intake Task
    const [patient] = await db
      .select()
      .from(patients)
      .where(eq(patients.id, resolvedPatientId));
    await db.insert(tasks).values({
      taskNumber: `TSK-WARD-${Date.now().toString().slice(-5)}`,
      title: `Inpatient Nursing Admission Handover: ${patient?.firstName} ${patient?.lastName}`,
      description: `New inpatient admitted to Bed ${bed.bedNumber}. Conduct baseline admission vitals, orientation, and allergy verification.`,
      taskType: "NURSING",
      priority: "URGENT",
      status: "NEW",
      patientId: resolvedPatientId,
      encounterId: encounter.id,
      departmentId,
      assignedRole: "nurse",
    });

    // 7. Audit Log
    await db.insert(auditLogs).values({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug || "doctor",
      action: "ADMIT_PATIENT",
      module: "IPD",
      resource: "IpdAdmission",
      resourceId: admissionNumber,
      afterState: {
        admissionNumber,
        patientId: resolvedPatientId,
        sourceEncounterId: sourceOpdEncounter?.id || null,
        bedId,
        wardId,
        encounterId: encounter.id,
      },
      reason: `Inpatient admission to Bed ${bed.bedNumber}: ${provisionalDiagnosis}`,
    });

    return NextResponse.json({
      success: true,
      admissionNumber,
      admissionId: admission.id,
      encounterId: encounter.id,
      sourceOpdEncounterId: sourceOpdEncounter?.id || null,
      sourceOpdNumber: sourceOpdEncounter?.encounterNumber || null,
      bedNumber: bed.bedNumber,
    });
  } catch (error) {
    console.error("Failed to execute inpatient admission:", error);
    return NextResponse.json(
      { error: "Internal server error", details: error.message },
      { status: 500 },
    );
  }
}
