import { NextResponse } from "next/server";
import { db } from "@/db";
import { opdServiceHeads, opdMasterCategories, opdMasterDiagnoses, opdLegacyDoctors, opdLegacyServices, opdLegacyTariffs, opdLegacyServiceRates, opdLegacyCategoryRates } from "@/db/schema";
import { asc } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";

function withoutSourceSystem(rows) {
  return rows.map(({ sourceSystem, ...rest }) => rest);
}

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const [serviceHeads, categories, diagnoses, doctors, services, tariffs, serviceRates, categoryRates] = await Promise.all([
      db.select().from(opdServiceHeads).orderBy(asc(opdServiceHeads.name)),
      db.select().from(opdMasterCategories).orderBy(asc(opdMasterCategories.name)),
      db.select().from(opdMasterDiagnoses).orderBy(asc(opdMasterDiagnoses.name)),
      db.select().from(opdLegacyDoctors).orderBy(asc(opdLegacyDoctors.name)),
      db.select().from(opdLegacyServices).orderBy(asc(opdLegacyServices.name)),
      db.select().from(opdLegacyTariffs).orderBy(asc(opdLegacyTariffs.name)),
      db.select().from(opdLegacyServiceRates),
      db.select().from(opdLegacyCategoryRates),
    ]);
    return NextResponse.json({
      serviceHeads: withoutSourceSystem(serviceHeads),
      categories: withoutSourceSystem(categories),
      diagnoses: withoutSourceSystem(diagnoses),
      doctors: withoutSourceSystem(doctors),
      services: withoutSourceSystem(services),
      tariffs,
      serviceRates,
      categoryRates,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
