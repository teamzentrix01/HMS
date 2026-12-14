import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const opdServiceHeads = pgTable("opd_service_heads", {
  id: serial("id").primaryKey(),
  legacyId: integer("legacy_id").notNull().unique(),
  name: text("name").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  sourceSystem: text("source_system").default("HIS_SQLSERVER").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const opdMasterCategories = pgTable("opd_master_categories", {
  id: serial("id").primaryKey(),
  legacyId: integer("legacy_id").notNull().unique(),
  name: text("name").notNull(),
  categoryType: text("category_type"),
  isActive: boolean("is_active").default(true).notNull(),
  sourceSystem: text("source_system").default("HIS_SQLSERVER").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const opdMasterDiagnoses = pgTable("opd_master_diagnoses", {
  id: serial("id").primaryKey(),
  legacyId: integer("legacy_id").notNull().unique(),
  name: text("name").notNull(),
  legacyDepartmentId: integer("legacy_department_id"),
  isActive: boolean("is_active").default(true).notNull(),
  sourceSystem: text("source_system").default("HIS_SQLSERVER").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const opdLegacyDoctors = pgTable("opd_legacy_doctors", {
  id: serial("id").primaryKey(),
  legacyId: integer("legacy_id").notNull().unique(),
  name: text("name").notNull(),
  registrationNumber: text("registration_number"),
  legacyDepartmentId: integer("legacy_department_id"),
  qualification: text("qualification"),
  designation: text("designation"),
  isActive: boolean("is_active").default(true).notNull(),
  sourceSystem: text("source_system").default("HIS_SQLSERVER").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const opdLegacyServices = pgTable("opd_legacy_services", {
  id: serial("id").primaryKey(),
  legacyId: integer("legacy_id").notNull().unique(),
  code: text("code"),
  name: text("name").notNull(),
  legacyHeadId: integer("legacy_head_id"),
  baseCharge: text("base_charge"),
  isActive: boolean("is_active").default(true).notNull(),
  sourceSystem: text("source_system").default("HIS_SQLSERVER").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const opdReferenceRules = pgTable("opd_reference_rules", {
  id: serial("id").primaryKey(),
  ruleType: text("rule_type").notNull(),
  name: text("name").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

