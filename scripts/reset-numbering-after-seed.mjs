/**
 * Resets numbering sequences after seed clinical data was removed.
 * Safe because patients/encounters/appointments counts are 0.
 * Requires CONFIRM_SEED_CLEANUP=YES
 */
import pg from "pg";

if (process.env.CONFIRM_SEED_CLEANUP !== "YES") {
  console.error("Set CONFIRM_SEED_CLEANUP=YES");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  const clinical = await client.query(`
    SELECT
      (SELECT COUNT(*)::int FROM patients) AS patients,
      (SELECT COUNT(*)::int FROM encounters) AS encounters,
      (SELECT COUNT(*)::int FROM appointments) AS appointments
  `);
  const { patients, encounters, appointments } = clinical.rows[0];
  if (patients || encounters || appointments) {
    throw new Error(
      `Refusing reset: clinical data present (patients=${patients}, encounters=${encounters}, appointments=${appointments})`
    );
  }

  await client.query("BEGIN");
  const resets = [
    ["UHID", 0],
    ["ENCOUNTER", 0],
    ["INVOICE", 0],
    ["LAB_SAMPLE", 0],
    ["PRESCRIPTION", 0],
    ["ADMISSION", 0],
    ["LAB_SPECIMEN", 0],
    ["RAD_STUDY", 0],
    ["DISPENSE", 0],
    ["PURCHASE_ORDER", 0],
    ["STOCK_TXN", 0],
  ];
  for (const [entity, seq] of resets) {
    const r = await client.query(
      `UPDATE numbering_rules SET current_sequence = $1, updated_at = CURRENT_TIMESTAMP WHERE entity_type = $2 RETURNING entity_type, current_sequence`,
      [seq, entity]
    );
    console.log(r.rows[0] || { entity_type: entity, skipped: true });
  }
  await client.query("COMMIT");
  console.log("Numbering sequences reset.");
} catch (e) {
  await client.query("ROLLBACK").catch(() => undefined);
  console.error(e.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
