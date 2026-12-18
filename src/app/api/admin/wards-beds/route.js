import { NextResponse } from "next/server";
import { db, pool } from "@/db";
import { wards, beds, patients } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";
import { eventBus } from "@/lib/events/event-bus";

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const wardList = await db.select().from(wards).orderBy(wards.name);
    const bedList = await db
      .select({
        id: beds.id,
        wardId: beds.wardId,
        bedNumber: beds.bedNumber,
        type: beds.type,
        status: beds.status,
        dailyCharge: beds.dailyCharge,
        currentPatientId: beds.currentPatientId,
        currentEncounterId: beds.currentEncounterId,
        cleaningAssignedTo: beds.cleaningAssignedTo,
        notes: beds.notes,
        patientName: patients.firstName,
        patientUhid: patients.uhid,
      })
      .from(beds)
      .leftJoin(patients, eq(beds.currentPatientId, patients.id))
      .orderBy(beds.bedNumber);

    // Prefer the imported HIS bed board when the local setup only contains a
    // small demo subset; this keeps the census aligned with the restored HIS.
    if (bedList.length < 50) {
      const [legacyWards, legacyBeds, legacyTariffs, masterTariffs] =
        await Promise.all([
          pool.query(
            "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_ward'",
          ),
          pool.query(
            "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_bed'",
          ),
          pool.query(
            "SELECT payload FROM his_ipd_report_rows WHERE source_table = 'h_tarif1'",
          ),
          pool.query("SELECT legacy_id, name FROM opd_legacy_tariffs"),
        ]);
      const value = (row, names) =>
        Object.entries(row || {}).find(
          ([key, item]) =>
            item != null &&
            item !== "" &&
            names.some((name) => key.toLowerCase().includes(name)),
        )?.[1] ?? null;
      const tariffs = new Map(
        legacyTariffs.rows.map(({ payload }) => [
          String(value(payload, ["tarif_kid", "tkid"])),
          payload,
        ]),
      );
      const tariffNames = new Map(
        masterTariffs.rows.map((row) => [String(row.legacy_id), row.name]),
      );
      const importedWards = legacyWards.rows.map(({ payload }) => ({
        id: value(payload, ["ward_kid"]),
        name: String(value(payload, ["ward_ename"]) || "Imported ward").trim(),
        code: `HIS-${value(payload, ["ward_kid"])}`,
        status:
          String(value(payload, ["ward_status"]) || "A").trim() === "A"
            ? "ACTIVE"
            : "INACTIVE",
        sourceReadOnly: true,
        beds: [],
      }));
      const wardMap = new Map(
        importedWards.map((ward) => [String(ward.id), ward]),
      );
      const importedBeds = legacyBeds.rows.map(({ payload }) => {
        const id = value(payload, ["bed_kid"]);
        const wardId = value(payload, ["bed_wardid"]);
        const tariffId = value(payload, ["bed_bedchrgtarifid"]);
        const tariff = tariffs.get(String(tariffId)) || {};
        const statusFlag = String(value(payload, ["bed_currstatusflg"]) || "V")
          .trim()
          .toUpperCase();
        const bed = {
          id,
          wardId,
          bedNumber: String(value(payload, ["bed_bedno"]) || id),
          type: String(value(payload, ["bed_roomno"]) || "Bed").trim(),
          tariffName: String(
            tariffNames.get(String(tariffId)) ||
              value(tariff, ["tarif_ename", "tarif_hname"]) ||
              `Tariff #${tariffId || "-"}`,
          ).trim(),
          status:
            String(value(payload, ["bed_status"]) || "A")
              .trim()
              .toUpperCase() === "D"
              ? "BLOCKED"
              : statusFlag === "O"
                ? "OCCUPIED"
                : "AVAILABLE",
          dailyCharge:
            value(tariff, ["tarif_chrg", "charges", "tarif_perc"]) || "0",
          sourceReadOnly: true,
        };
        wardMap.get(String(wardId))?.beds.push(bed);
        return bed;
      });
      return NextResponse.json({
        wards: importedWards,
        beds: importedBeds,
        source: "HIS_SQLSERVER",
      });
    }

    return NextResponse.json({
      wards: wardList,
      beds: bedList,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getCurrentSession();
    if (!session)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!["super_admin", "hospital_admin"].includes(session.roleSlug)) {
      return NextResponse.json(
        { error: "Only hospital administrators can create wards or beds." },
        { status: 403 },
      );
    }
    const body = await request.json();
    if (body.kind === "ward") {
      if (!body.name || !body.code || !body.type || !body.floor)
        return NextResponse.json(
          { error: "Name, code, type and floor are required" },
          { status: 400 },
        );
      const [ward] = await db
        .insert(wards)
        .values({
          name: body.name.trim(),
          code: body.code.trim().toUpperCase(),
          type: body.type,
          floor: body.floor.trim(),
          wing: body.wing?.trim() || null,
          genderRestriction: body.genderRestriction || "NONE",
          totalBeds: 0,
        })
        .returning();
      return NextResponse.json({ success: true, ward }, { status: 201 });
    }
    if (body.kind === "bed") {
      if (!body.wardId || !body.bedNumber)
        return NextResponse.json(
          { error: "Ward and bed number are required" },
          { status: 400 },
        );
      const [bed] = await db
        .insert(beds)
        .values({
          wardId: Number(body.wardId),
          bedNumber: body.bedNumber.trim(),
          type: body.type || "STANDARD",
          dailyCharge: String(body.dailyCharge || "0"),
          status: "AVAILABLE",
        })
        .returning();
      return NextResponse.json({ success: true, bed }, { status: 201 });
    }
    return NextResponse.json(
      { error: "Unsupported master type" },
      { status: 400 },
    );
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (
      !["super_admin", "hospital_admin", "nurse"].includes(session.roleSlug)
    ) {
      return NextResponse.json(
        { error: "You do not have permission to update bed state." },
        { status: 403 },
      );
    }

    const { bedId, status, notes, cleaningAssignedTo } = await request.json();

    if (!bedId || !status) {
      return NextResponse.json(
        { error: "Bed ID and Status are required" },
        { status: 400 },
      );
    }

    const currentBed = await db
      .select()
      .from(beds)
      .where(eq(beds.id, bedId))
      .limit(1);
    if (currentBed.length === 0) {
      return NextResponse.json({ error: "Bed not found" }, { status: 404 });
    }

    const updateFields = {
      status,
      updatedAt: new Date(),
    };
    if (notes !== undefined) updateFields.notes = notes;
    if (cleaningAssignedTo !== undefined)
      updateFields.cleaningAssignedTo = cleaningAssignedTo;

    // If changing to CLEANING, emit bed.cleaning_requested
    if (status === "CLEANING") {
      await eventBus.emit("bed.cleaning_requested", {
        bedId,
        bedNumber: currentBed[0].bedNumber,
      });
    }

    // If bed is made AVAILABLE after cleaning, clear current patient
    if (status === "AVAILABLE") {
      updateFields.currentPatientId = null;
      updateFields.currentEncounterId = null;
      updateFields.cleaningAssignedTo = null;
    }

    await db.update(beds).set(updateFields).where(eq(beds.id, bedId));

    await logAuditEvent({
      userId: session.id,
      userEmail: session.email,
      userRole: session.roleSlug,
      action: "UPDATE",
      module: "ADMIN",
      resource: "Bed",
      resourceId: String(bedId),
      beforeState: currentBed[0],
      afterState: { ...currentBed[0], ...updateFields },
      reason: `Updated bed ${currentBed[0].bedNumber} state to ${status}`,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
