import { execFileSync } from "node:child_process";
import pg from "pg";

const { Pool } = pg;
const sqlcmd = "C:\\Program Files\\Microsoft SQL Server\\Client SDK\\ODBC\\180\\Tools\\Binn\\SQLCMD.EXE";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function sqlRows(query) {
  const raw = execFileSync(sqlcmd, ["-S", "localhost\\SQLEXPRESS", "-E", "-C", "-h", "-1", "-W", "-s", "|", "-Q", `SET NOCOUNT ON; ${query}`], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  return raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => line.split("|").map((value) => value.trim()));
}

function textOrNull(value) { return value && value !== "NULL" ? value : null; }
function intOrNull(value) { return textOrNull(value) ? Number(value) : null; }
function active(value) { return String(value || "").toUpperCase() === "A" || String(value || "").toUpperCase() === "Y"; }

async function upsert(client, table, key, values) {
  const columns = Object.keys(values);
  const params = columns.map((column) => values[column]);
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
  const updates = columns.filter((column) => column !== key).map((column) => `${column}=EXCLUDED.${column}`).join(", ");
  await client.query(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders}) ON CONFLICT (${key}) DO UPDATE SET ${updates}, updated_at=CURRENT_TIMESTAMP`, params);
}

async function main() {
  const client = await pool.connect();
  const summary = {};
  try {
    await client.query("BEGIN");

    const departments = sqlRows("SELECT dept_kid, dept_ename, dept_status FROM HIS.dbo.h_dept WHERE dept_status = 'A'");
    for (const [legacyId, name, status] of departments) {
      await upsert(client, "opd_service_heads", "legacy_id", { legacy_id: Number(legacyId), name, is_active: active(status) });
    }
    summary.departmentsAsHeads = departments.length;

    const categories = sqlRows("SELECT pct_kid, pct_ename, pct_status, pct_type FROM HIS.dbo.h_pct WHERE pct_status = 'A'");
    for (const [legacyId, name, status, type] of categories) {
      await upsert(client, "opd_master_categories", "legacy_id", { legacy_id: Number(legacyId), name, category_type: textOrNull(type), is_active: active(status) });
    }
    summary.categories = categories.length;

    const diagnoses = sqlRows("SELECT Diagnosis_kid, Diagnosis_ename, Diagnosis_Status, Diagnosis_deptid FROM HIS.dbo.CL_Diagnosis WHERE Diagnosis_Status = 'A'");
    for (const [legacyId, name, status, departmentId] of diagnoses) {
      await upsert(client, "opd_master_diagnoses", "legacy_id", { legacy_id: Number(legacyId), name, legacy_department_id: intOrNull(departmentId), is_active: active(status) });
    }
    summary.diagnoses = diagnoses.length;

    const doctors = sqlRows("SELECT doc_kid, doc_ename, doc_regnno, doc_deptid, doc_qual, doc_designation, doc_actflg FROM HIS.dbo.h_doc WHERE doc_actflg = 'Y'");
    for (const [legacyId, name, registrationNumber, departmentId, qualification, designation, status] of doctors) {
      await upsert(client, "opd_legacy_doctors", "legacy_id", { legacy_id: Number(legacyId), name, registration_number: textOrNull(registrationNumber), legacy_department_id: intOrNull(departmentId), qualification: textOrNull(qualification), designation: textOrNull(designation), is_active: active(status) });
    }
    summary.doctors = doctors.length;

    const services = sqlRows("SELECT sdt_kid, sdt_code, sdt_ename, sdt_chrg, sdt_shdid, sdt_actflg FROM HIS.dbo.h_sdt WHERE sdt_actflg = 'Y'");
    summary.services = services.length;
    const headIds = new Set();
    for (const [legacyId, code, name, charge, headId, status] of services) {
      const numericHeadId = intOrNull(headId);
      if (numericHeadId) headIds.add(numericHeadId);
      await upsert(client, "opd_legacy_services", "legacy_id", { legacy_id: Number(legacyId), code: textOrNull(code), name: name.trim(), legacy_head_id: numericHeadId, base_charge: textOrNull(charge) || "0", is_active: active(status) });
    }
    for (const legacyId of headIds) {
      await upsert(client, "opd_service_heads", "legacy_id", { legacy_id: legacyId, name: `Service Head ${legacyId}`, is_active: true });
    }
    summary.serviceHeads = headIds.size;

    await client.query("COMMIT");
    console.log(JSON.stringify({ success: true, imported: summary }, null, 2));
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
