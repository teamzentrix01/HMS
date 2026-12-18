import { execFileSync } from "node:child_process";
import pg from "pg";

const { Pool } = pg;
const sqlcmd =
  "C:\\Program Files\\Microsoft SQL Server\\Client SDK\\ODBC\\180\\Tools\\Binn\\SQLCMD.EXE";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const sourceDatabase = process.env.HIS_SOURCE_DB || "HIS_SOURCE";

function sqlRows(query) {
  const raw = execFileSync(
    sqlcmd,
    [
      "-S",
      "localhost\\SQLEXPRESS",
      "-E",
      "-C",
      "-d",
      sourceDatabase,
      "-h",
      "-1",
      "-W",
      "-s",
      "|",
      "-Q",
      `SET NOCOUNT ON; ${query}`,
    ],
    { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
  );
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split("|").map((value) => value.trim()));
}

function textOrNull(value) {
  return value && value !== "NULL" ? value : null;
}
function intOrNull(value) {
  return textOrNull(value) ? Number(value) : null;
}
function active(value) {
  return (
    String(value || "").toUpperCase() === "A" ||
    String(value || "").toUpperCase() === "Y"
  );
}

async function upsert(client, table, key, values) {
  const columns = Object.keys(values);
  const params = columns.map((column) => values[column]);
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
  const updates = columns
    .filter((column) => column !== key)
    .map((column) => `${column}=EXCLUDED.${column}`)
    .join(", ");
  await client.query(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders}) ON CONFLICT (${key}) DO UPDATE SET ${updates}, updated_at=CURRENT_TIMESTAMP`,
    params,
  );
}

async function upsertMany(client, table, key, rows) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const updates = columns
    .filter((column) => column !== key)
    .map((column) => `${column}=EXCLUDED.${column}`)
    .join(", ");
  for (let start = 0; start < rows.length; start += 200) {
    const chunk = rows.slice(start, start + 200);
    const params = [];
    const values = chunk
      .map(
        (row) =>
          `(${columns
            .map((column) => {
              params.push(row[column]);
              return `$${params.length}`;
            })
            .join(", ")})`,
      )
      .join(", ");
    await client.query(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${values} ON CONFLICT (${key}) DO UPDATE SET ${updates}, updated_at=CURRENT_TIMESTAMP`,
      params,
    );
    if (rows.length > 500)
      console.log(
        `${table}: ${Math.min(start + chunk.length, rows.length)}/${rows.length}`,
      );
  }
}

async function insertMany(client, table, rows) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  for (let start = 0; start < rows.length; start += 200) {
    const chunk = rows.slice(start, start + 200);
    const params = [];
    const values = chunk
      .map(
        (row) =>
          `(${columns
            .map((column) => {
              params.push(row[column]);
              return `$${params.length}`;
            })
            .join(", ")})`,
      )
      .join(", ");
    await client.query(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${values}`,
      params,
    );
  }
}

async function main() {
  const client = await pool.connect();
  const summary = {};
  try {
    await client.query("BEGIN");

    // Import the complete HIS master, including inactive rows. Inactive entries
    // remain visible in the master audit and are blocked from new workflows by
    // is_active; filtering them here made the counts differ from HIS.
    const departments = sqlRows(
      "SELECT dept_kid, dept_ename, dept_status FROM dbo.h_dept",
    );
    await upsertMany(
      client,
      "opd_legacy_departments",
      "legacy_id",
      departments.map(([legacyId, name, status]) => ({
        legacy_id: Number(legacyId),
        name: name.trim(),
        is_active: active(status),
      })),
    );
    await upsertMany(
      client,
      "opd_service_heads",
      "legacy_id",
      departments.map(([legacyId, name, status]) => ({
        legacy_id: Number(legacyId),
        name,
        is_active: active(status),
      })),
    );
    summary.departmentsAsHeads = departments.length;

    const categories = sqlRows(
      "SELECT pct_kid, pct_ename, pct_status, pct_type FROM dbo.h_pct",
    );
    await upsertMany(
      client,
      "opd_master_categories",
      "legacy_id",
      categories.map(([legacyId, name, status, type]) => ({
        legacy_id: Number(legacyId),
        name,
        category_type: textOrNull(type),
        is_active: active(status),
      })),
    );
    summary.categories = categories.length;

    const diagnoses = sqlRows(
      "SELECT Diagnosis_kid, Diagnosis_ename, Diagnosis_Status, Diagnosis_deptid FROM dbo.CL_Diagnosis",
    );
    await upsertMany(
      client,
      "opd_master_diagnoses",
      "legacy_id",
      diagnoses.map(([legacyId, name, status, departmentId]) => ({
        legacy_id: Number(legacyId),
        name,
        legacy_department_id: intOrNull(departmentId),
        is_active: active(status),
      })),
    );
    summary.diagnoses = diagnoses.length;

    const doctors = sqlRows(
      "SELECT doc_kid, doc_ename, doc_regnno, doc_deptid, doc_qual, doc_designation, doc_actflg, doc_visit FROM dbo.h_doc",
    );
    await upsertMany(
      client,
      "opd_legacy_doctors",
      "legacy_id",
      doctors.map(
        ([
          legacyId,
          name,
          registrationNumber,
          departmentId,
          qualification,
          designation,
          status,
          visitFlag,
        ]) => ({
          legacy_id: Number(legacyId),
          name,
          registration_number: textOrNull(registrationNumber),
          legacy_department_id: intOrNull(departmentId),
          qualification: textOrNull(qualification),
          designation: textOrNull(designation),
          visit_flag: textOrNull(visitFlag),
          is_active: active(status),
        }),
      ),
    );
    summary.doctors = doctors.length;

    const services = sqlRows(
      "SELECT sdt_kid, sdt_code, sdt_ename, sdt_chrg, sdt_shdid, sdt_actflg FROM dbo.h_sdt",
    );
    summary.services = services.length;
    const headIds = new Set();
    const serviceRows = services.map(
      ([legacyId, code, name, charge, headId, status]) => {
        const numericHeadId = intOrNull(headId);
        if (numericHeadId) headIds.add(numericHeadId);
        return {
          legacy_id: Number(legacyId),
          code: textOrNull(code),
          name: name.trim(),
          legacy_head_id: numericHeadId,
          base_charge: textOrNull(charge) || "0",
          is_active: active(status),
        };
      },
    );
    await upsertMany(client, "opd_legacy_services", "legacy_id", serviceRows);
    await upsertMany(
      client,
      "opd_service_heads",
      "legacy_id",
      [...headIds].map((legacyId) => ({
        legacy_id: legacyId,
        name: `Service Head ${legacyId}`,
        is_active: true,
      })),
    );
    summary.serviceHeads = headIds.size;

    const tariffs = sqlRows(
      "SELECT tarif_kid, tarif_ename, tarif_perc, tarif_Billing, tarif_drvisit, tarif_bedcharges, tarif_status FROM dbo.h_tarif",
    );
    await upsertMany(
      client,
      "opd_legacy_tariffs",
      "legacy_id",
      tariffs.map(
        ([
          legacyId,
          name,
          percentage,
          billingFlag,
          visitFlag,
          bedChargeFlag,
          status,
        ]) => ({
          legacy_id: Number(legacyId),
          name: name.trim(),
          percentage: textOrNull(percentage),
          billing_flag: textOrNull(billingFlag),
          visit_flag: textOrNull(visitFlag),
          bed_charge_flag: textOrNull(bedChargeFlag),
          is_active: active(status),
        }),
      ),
    );
    summary.tariffs = tariffs.length;

    const serviceRates = sqlRows(
      "SELECT sdtchrg_sdtid, sdtchrg_pctid, sdtchrg_amount, sdtchrg_datefrom, sdtchrg_dateto, sdtchrg_shdid FROM dbo.h_sdtchrg",
    );
    await client.query("DELETE FROM opd_legacy_service_rates");
    await insertMany(
      client,
      "opd_legacy_service_rates",
      serviceRates.map(
        ([serviceId, categoryId, amount, validFrom, validTo, headId]) => ({
          legacy_service_id: Number(serviceId),
          legacy_category_id: intOrNull(categoryId),
          legacy_head_id: intOrNull(headId),
          amount: textOrNull(amount),
          valid_from: textOrNull(validFrom),
          valid_to: textOrNull(validTo),
        }),
      ),
    );
    summary.serviceRates = serviceRates.length;

    const categoryRates = sqlRows(
      "SELECT cattarifPerc_pctid, cattarifPerc_tarifid, cattarifPerc_sercperc FROM dbo.h_cattarifPerc",
    );
    await client.query("DELETE FROM opd_legacy_category_rates");
    await insertMany(
      client,
      "opd_legacy_category_rates",
      categoryRates.map(([categoryId, tariffId, discount]) => ({
        legacy_category_id: Number(categoryId),
        legacy_tariff_id: Number(tariffId),
        service_discount_percent: textOrNull(discount),
      })),
    );
    summary.categoryRates = categoryRates.length;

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
