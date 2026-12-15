/**
 * Removes confirmed seed/demo clinical & inventory data from Neon.
 * PRESERVES:
 *  - All HIS_SQLSERVER OPD legacy/master tables
 *  - Hospital scaffolding (hospitals, branches, departments, wards, beds structure,
 *    roles, permissions, numbering rules, hospital_settings, services/tariffs)
 *  - Demo login users (required for auth until real staff accounts exist)
 *
 * Requires: CONFIRM_SEED_CLEANUP=YES
 * Optional dry run: DRY_RUN=1
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const SEED_UHIDS = ["JGY-2026-01001", "JGY-2026-01002", "JGY-2026-01003", "JGY-2026-01004"];
const SEED_ENCOUNTERS = ["ENC-2026-02001", "ENC-IPD-2026-00101"];
const DRY_RUN = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";

async function count(client, sql, params = []) {
  const r = await client.query(sql, params);
  return Number(r.rows[0]?.n || 0);
}

async function snapshot(client) {
  const tables = [
    "patients",
    "encounters",
    "appointments",
    "prescriptions",
    "prescription_items",
    "orders",
    "order_items",
    "vitals",
    "consultation_notes",
    "patient_allergies",
    "patient_conditions",
    "notifications",
    "audit_logs",
    "break_glass_access",
    "ipd_admissions",
    "emar_records",
    "nursing_care_notes",
    "suppliers",
    "inventory_items",
    "inventory_batches",
    "inventory_categories",
    "inventory_stores",
    "lab_test_catalog",
    "radiology_modalities",
    "opd_legacy_services",
    "opd_legacy_doctors",
    "opd_master_diagnoses",
    "opd_service_heads",
    "users",
  ];
  const out = {};
  for (const t of tables) {
    try {
      out[t] = await count(client, `SELECT COUNT(*)::int AS n FROM ${t}`);
    } catch {
      out[t] = null;
    }
  }
  return out;
}

async function main() {
  if (process.env.CONFIRM_SEED_CLEANUP !== "YES") {
    console.error("Refusing to run. Set CONFIRM_SEED_CLEANUP=YES to execute.");
    console.error("Dry-run first: DRY_RUN=1 CONFIRM_SEED_CLEANUP=YES node --env-file=.env scripts/cleanup-seed-demo-data.mjs");
    process.exit(1);
  }

  const client = await pool.connect();
  const before = await snapshot(client);
  const report = {
    ranAt: new Date().toISOString(),
    dryRun: DRY_RUN,
    before,
    deleted: {},
    preserved: {
      hisSqlServerTables: [
        "opd_legacy_services",
        "opd_legacy_doctors",
        "opd_legacy_tariffs",
        "opd_legacy_category_rates",
        "opd_master_categories",
        "opd_master_diagnoses",
        "opd_service_heads",
      ],
      authUsersKept: true,
      hospitalScaffoldingKept: true,
    },
    after: null,
  };

  console.log("=== BEFORE COUNTS ===");
  console.log(JSON.stringify(before, null, 2));

  const seedPatients = await client.query(
    `SELECT id, uhid, first_name, last_name FROM patients WHERE uhid = ANY($1)`,
    [SEED_UHIDS]
  );
  const patientIds = seedPatients.rows.map((r) => r.id);
  console.log("\nConfirmed seed patients:", seedPatients.rows);

  if (!patientIds.length) {
    console.log("No seed patients found. Nothing clinical to delete.");
    report.after = before;
    writeReport(report);
    client.release();
    await pool.end();
    return;
  }

  try {
    await client.query("BEGIN");

    // Clear bed occupancy pointing at seed patients
    const bedClear = await client.query(
      `UPDATE beds
       SET status = 'AVAILABLE',
           current_patient_id = NULL,
           current_encounter_id = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE current_patient_id = ANY($1)
       RETURNING id, bed_number`,
      [patientIds]
    );
    report.deleted.beds_cleared = bedClear.rowCount;

    // Dependent clinical deletes (seed patients only)
    const deleteSteps = [
      ["emar_records", `DELETE FROM emar_records WHERE patient_id = ANY($1)`],
      ["nursing_care_notes", `DELETE FROM nursing_care_notes WHERE patient_id = ANY($1)`],
      ["ipd_transfers", `DELETE FROM ipd_transfers WHERE patient_id = ANY($1)`],
      ["discharge_summaries", `DELETE FROM discharge_summaries WHERE patient_id = ANY($1)`],
      ["ipd_admissions", `DELETE FROM ipd_admissions WHERE patient_id = ANY($1)`],
      ["pharmacy_dispense_items", `DELETE FROM pharmacy_dispense_items WHERE dispense_id IN (SELECT id FROM pharmacy_dispenses WHERE patient_id = ANY($1))`],
      ["pharmacy_dispenses", `DELETE FROM pharmacy_dispenses WHERE patient_id = ANY($1)`],
      ["lab_results", `DELETE FROM lab_results WHERE patient_id = ANY($1)`],
      ["lab_specimens", `DELETE FROM lab_specimens WHERE patient_id = ANY($1)`],
      ["radiology_studies", `DELETE FROM radiology_studies WHERE patient_id = ANY($1)`],
      ["prescription_items", `DELETE FROM prescription_items WHERE prescription_id IN (SELECT id FROM prescriptions WHERE patient_id = ANY($1))`],
      ["prescriptions", `DELETE FROM prescriptions WHERE patient_id = ANY($1)`],
      ["order_items", `DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE patient_id = ANY($1))`],
      ["orders", `DELETE FROM orders WHERE patient_id = ANY($1)`],
      ["vitals", `DELETE FROM vitals WHERE patient_id = ANY($1)`],
      ["consultation_notes", `DELETE FROM consultation_notes WHERE patient_id = ANY($1)`],
      ["opd_activities", `DELETE FROM opd_activities WHERE patient_id = ANY($1)`],
      ["tasks", `DELETE FROM tasks WHERE patient_id = ANY($1)`],
      ["appointments", `DELETE FROM appointments WHERE patient_id = ANY($1)`],
      ["encounters", `DELETE FROM encounters WHERE patient_id = ANY($1)`],
      ["patient_allergies", `DELETE FROM patient_allergies WHERE patient_id = ANY($1)`],
      ["patient_conditions", `DELETE FROM patient_conditions WHERE patient_id = ANY($1)`],
      ["patients", `DELETE FROM patients WHERE id = ANY($1)`],
    ];

    for (const [label, sql] of deleteSteps) {
      try {
        const r = await client.query(sql, [patientIds]);
        report.deleted[label] = r.rowCount;
        console.log(`Deleted ${r.rowCount} from ${label}`);
      } catch (e) {
        if (e.code === "42P01") {
          report.deleted[label] = `skipped (missing table)`;
        } else {
          throw e;
        }
      }
    }

    // Also remove seed encounters by number if any orphaned
    await client.query(`DELETE FROM encounters WHERE encounter_number = ANY($1)`, [SEED_ENCOUNTERS]).catch(() => undefined);

    // Seed notifications / sample audit / break-glass tied to demo narrative
    const notif = await client.query(`
      DELETE FROM notifications
      WHERE title ILIKE '%Troponin%'
         OR title ILIKE '%NABH Compliance%'
         OR message ILIKE '%JGY-2026-0100%'
         OR message ILIKE '%Rajesh Sharma%'
      RETURNING id
    `);
    report.deleted.seed_notifications = notif.rowCount;

    const bg = await client.query(`
      DELETE FROM break_glass_access
      WHERE reason ILIKE '%demo%'
         OR reason ILIKE '%seed%'
         OR patient_id = ANY($1)
      RETURNING id
    `, [patientIds]);
    report.deleted.break_glass_access = bg.rowCount;

    // Seed inventory stack (confirmed from seed.js — .demo supplier emails)
    const invDeletes = [
      ["inventory_stock_transactions", `DELETE FROM inventory_stock_transactions`],
      ["purchase_order_items", `DELETE FROM purchase_order_items`],
      ["purchase_orders", `DELETE FROM purchase_orders`],
      ["inventory_batches", `DELETE FROM inventory_batches`],
      ["inventory_items", `DELETE FROM inventory_items`],
      ["inventory_categories", `DELETE FROM inventory_categories`],
      ["inventory_stores", `DELETE FROM inventory_stores`],
      ["suppliers", `DELETE FROM suppliers WHERE email ILIKE '%.demo' OR code LIKE 'SUP-00%'`],
      ["lab_test_catalog", `DELETE FROM lab_test_catalog`],
      ["radiology_modalities", `DELETE FROM radiology_modalities`],
    ];
    for (const [label, sql] of invDeletes) {
      try {
        const r = await client.query(sql);
        report.deleted[label] = r.rowCount;
        console.log(`Deleted ${r.rowCount} from ${label}`);
      } catch (e) {
        if (e.code === "42P01") {
          report.deleted[label] = `skipped (missing table)`;
        } else {
          throw e;
        }
      }
    }

    // Verify HIS tables untouched
    const hisCheck = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM opd_legacy_services) AS services,
        (SELECT COUNT(*)::int FROM opd_legacy_doctors) AS doctors,
        (SELECT COUNT(*)::int FROM opd_master_diagnoses) AS diagnoses,
        (SELECT COUNT(*)::int FROM opd_service_heads) AS heads
    `);
    report.hisIntegrity = hisCheck.rows[0];
    if (
      hisCheck.rows[0].services !== before.opd_legacy_services ||
      hisCheck.rows[0].doctors !== before.opd_legacy_doctors ||
      hisCheck.rows[0].diagnoses !== before.opd_master_diagnoses ||
      hisCheck.rows[0].heads !== before.opd_service_heads
    ) {
      throw new Error("HIS_SQLSERVER master counts changed unexpectedly — rolling back");
    }

    // Verify no seed patients remain
    const remaining = await count(
      client,
      `SELECT COUNT(*)::int AS n FROM patients WHERE uhid = ANY($1)`,
      [SEED_UHIDS]
    );
    if (remaining > 0) throw new Error(`Seed patients still present: ${remaining}`);

    if (DRY_RUN) {
      await client.query("ROLLBACK");
      console.log("\nDRY RUN — rolled back. No changes committed.");
    } else {
      await client.query("COMMIT");
      console.log("\nCOMMITTED seed cleanup.");
    }

    report.after = await snapshot(client);
    console.log("\n=== AFTER COUNTS ===");
    console.log(JSON.stringify(report.after, null, 2));
    writeReport(report);
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("Cleanup failed, rolled back:", e.message);
    report.error = e.message;
    writeReport(report);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

function writeReport(report) {
  const dir = path.join(process.cwd(), "scripts", "cleanup-reports");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `seed-cleanup-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(`\nReport written: ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
