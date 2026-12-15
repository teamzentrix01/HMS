/**
 * Clears beds left OCCUPIED by seed with no linked patient, and removes
 * remaining seed-themed notifications. Requires CONFIRM_SEED_CLEANUP=YES.
 */
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.CONFIRM_SEED_CLEANUP !== "YES") {
  console.error("Set CONFIRM_SEED_CLEANUP=YES");
  process.exit(1);
}

const client = await pool.connect();
try {
  await client.query("BEGIN");

  const beds = await client.query(`
    UPDATE beds
    SET status = 'AVAILABLE',
        current_patient_id = NULL,
        current_encounter_id = NULL,
        updated_at = CURRENT_TIMESTAMP
    WHERE status = 'OCCUPIED'
      AND current_patient_id IS NULL
    RETURNING id, bed_number
  `);
  console.log("Cleared orphan occupied beds:", beds.rows);

  const notifs = await client.query(`
    DELETE FROM notifications
    WHERE title ILIKE '%Bed Sanitization%'
       OR title ILIKE '%Low Inventory%'
       OR message ILIKE '%Noradrenaline%'
       OR message ILIKE '%Housekeeping terminal cleaning%'
    RETURNING id, title
  `);
  console.log("Removed seed notifications:", notifs.rows);

  // Preserve HIS counts
  const his = await client.query(`
    SELECT COUNT(*)::int AS n FROM opd_legacy_services WHERE source_system = 'HIS_SQLSERVER'
  `);
  if (his.rows[0].n !== 6749) {
    throw new Error(`HIS services unexpected: ${his.rows[0].n}`);
  }

  await client.query("COMMIT");
  console.log("Committed orphan bed / notification cleanup");
} catch (e) {
  await client.query("ROLLBACK");
  console.error(e);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
