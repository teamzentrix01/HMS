import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const sqlcmd = "C:\\Program Files\\Microsoft SQL Server\\Client SDK\\ODBC\\180\\Tools\\Binn\\SQLCMD.EXE";
const sourceDatabase = process.env.HIS_SOURCE_DB || "HIS_SOURCE";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const ipdSources = {
  admissions: ["h_addh", "h_addha", "h_AddhDet", "h_addhDoc", "h_addhDiag", "h_IPDBedAllocation"],
  wardsAndBeds: ["h_ward", "h_wardtype", "h_bed", "h_CurrBedPos", "h_DeptWardLnk", "h_DocWardLnk", "h_BedBlock"],
  transfers: ["h_CaseTransfer"],
  discharge: ["h_PtdischargeAdv", "h_PtDischargeData", "h_DischargeHeader", "h_dischargereason", "h_DischargeType", "h_IpdPtFileRec"],
  billing: ["h_TrmipdBill", "h_ipdrecpt", "h_ipdbilltemplatedet", "h_tarif1", "h_TrmipdBill"],
};

function sqlText(query) {
  return execFileSync(sqlcmd, [
    "-S", "localhost\\SQLEXPRESS", "-E", "-C", "-d", sourceDatabase,
    "-w", "65535", "-y", "0", "-Y", "0", "-Q", `SET NOCOUNT ON; ${query}`,
  ], { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
}

function availableTables() {
  const names = [...new Set(Object.values(ipdSources).flat())];
  const escaped = names.map((name) => `'${name.replaceAll("'", "''")}'`).join(",");
  const raw = sqlText(`SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='dbo' AND TABLE_NAME IN (${escaped})`);
  return new Set(raw.split(/\r?\n/).map((value) => value.trim()).filter((value) => names.includes(value)));
}

function rowsFor(table) {
  const raw = sqlText(`SELECT (SELECT sourceRow.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS json_row FROM dbo.${table} AS sourceRow`);
  return raw.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.startsWith("{") && line.endsWith("}")).map((line) => JSON.parse(line));
}

function sourceKey(row, index) {
  const entry = Object.entries(row).find(([name, value]) => value != null && value !== "" && /(kid|id|no)$/i.test(name));
  return `${String(entry?.[1] ?? createHash("sha1").update(JSON.stringify(row)).digest("hex"))}-${index}`;
}

function reportDate(row) {
  const entry = Object.entries(row).find(([name, value]) => value && /(date|time|dt)$/i.test(name) && !/(birth|dob)$/i.test(name));
  if (!entry?.[1]) return null;
  const parsed = new Date(entry[1]);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

async function main() {
  const client = await pool.connect();
  const available = availableTables();
  const imported = {};
  try {
    for (const [group, tables] of Object.entries(ipdSources)) {
      for (const table of [...new Set(tables)]) {
        if (!available.has(table)) continue;
        const rows = rowsFor(table);
        await client.query("DELETE FROM his_ipd_report_rows WHERE source_table = $1", [table]);
        for (let start = 0; start < rows.length; start += 250) {
          const chunk = rows.slice(start, start + 250);
          const params = [];
          const values = chunk.map((row, offset) => {
            params.push(table, sourceKey(row, start + offset), group, reportDate(row), JSON.stringify(row));
            const base = params.length - 5;
            return `($${base + 1}::text,$${base + 2}::text,$${base + 3}::text,NULLIF($${base + 4}::text,'')::timestamp,$${base + 5}::jsonb)`;
          }).join(",");
          if (values) await client.query(`INSERT INTO his_ipd_report_rows (source_table, source_key, report_group, report_date, payload) VALUES ${values} ON CONFLICT (source_table, source_key) DO UPDATE SET report_group=EXCLUDED.report_group, report_date=EXCLUDED.report_date, payload=EXCLUDED.payload, imported_at=CURRENT_TIMESTAMP`, params);
        }
        imported[table] = rows.length;
        console.log(`${table}: ${rows.length}`);
      }
    }
    console.log(JSON.stringify({ success: true, imported }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
