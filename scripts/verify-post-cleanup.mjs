import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const c = await pool.connect();

try {
  console.log("=== POST-CLEANUP VERIFICATION ===\n");

  const seedPatients = await c.query(
    `SELECT id, uhid FROM patients WHERE uhid = ANY($1)`,
    [["JGY-2026-01001", "JGY-2026-01002", "JGY-2026-01003", "JGY-2026-01004"]]
  );
  console.log("Seed patients remaining:", seedPatients.rowCount);

  const clinical = await c.query(`
    SELECT
      (SELECT COUNT(*)::int FROM patients) AS patients,
      (SELECT COUNT(*)::int FROM encounters) AS encounters,
      (SELECT COUNT(*)::int FROM appointments) AS appointments,
      (SELECT COUNT(*)::int FROM ipd_admissions) AS ipd_admissions
  `);
  console.log("Clinical counts:", clinical.rows[0]);

  const his = await c.query(`
    SELECT
      (SELECT COUNT(*)::int FROM opd_legacy_services WHERE source_system = 'HIS_SQLSERVER') AS his_services,
      (SELECT COUNT(*)::int FROM opd_legacy_doctors WHERE source_system = 'HIS_SQLSERVER') AS his_doctors,
      (SELECT COUNT(*)::int FROM opd_master_diagnoses WHERE source_system = 'HIS_SQLSERVER') AS his_diagnoses,
      (SELECT COUNT(*)::int FROM opd_service_heads WHERE source_system = 'HIS_SQLSERVER') AS his_heads,
      (SELECT COUNT(*)::int FROM opd_master_categories WHERE source_system = 'HIS_SQLSERVER') AS his_categories,
      (SELECT COUNT(*)::int FROM opd_legacy_tariffs) AS his_tariffs,
      (SELECT COUNT(*)::int FROM opd_legacy_category_rates) AS his_category_rates
  `);
  console.log("HIS_SQLSERVER masters:", his.rows[0]);

  const occupied = await c.query(`
    SELECT COUNT(*)::int AS n FROM beds WHERE current_patient_id IS NOT NULL OR status = 'OCCUPIED'
  `);
  console.log("Beds still occupied / with patient id:", occupied.rows[0].n);

  const fkOrphans = await c.query(`
    SELECT
      (SELECT COUNT(*)::int FROM beds b
        WHERE b.current_patient_id IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM patients p WHERE p.id = b.current_patient_id)) AS orphan_bed_patients,
      (SELECT COUNT(*)::int FROM encounters e
        WHERE NOT EXISTS (SELECT 1 FROM patients p WHERE p.id = e.patient_id)) AS orphan_encounters,
      (SELECT COUNT(*)::int FROM appointments a
        WHERE NOT EXISTS (SELECT 1 FROM patients p WHERE p.id = a.patient_id)) AS orphan_appointments
  `);
  console.log("Orphan FK checks:", fkOrphans.rows[0]);

  const notifs = await c.query(`SELECT id, title, LEFT(message, 80) AS message FROM notifications ORDER BY id`);
  console.log("Remaining notifications:", JSON.stringify(notifs.rows, null, 2));

  const users = await c.query(`SELECT id, email, first_name, last_name FROM users ORDER BY id`);
  console.log("Auth users retained:", JSON.stringify(users.rows, null, 2));

  console.log("\nOK: verification complete");
} finally {
  c.release();
  await pool.end();
}
