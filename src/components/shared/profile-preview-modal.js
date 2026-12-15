"use client";

import React from "react";
import { UserRound } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";

export function ProfilePreviewModal({ open, onClose, title, subtitle, badge, initials, fields = [], actions }) {
  return (
    <Modal isOpen={open} onClose={onClose} title="Profile preview" description="Read-only summary of the selected record" maxWidth="max-w-xl">
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-xl border border-teal-100 bg-teal-50/60 p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-700 text-lg font-bold text-white">
            {initials || <UserRound className="h-5 w-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="truncate text-base font-bold text-slate-900">{title || "Record"}</h4>
            {subtitle && <p className="truncate text-xs text-slate-600">{subtitle}</p>}
          </div>
          {badge && <Badge variant={badge.variant || "teal"}>{badge.label}</Badge>}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {fields.filter((field) => field.value !== undefined && field.value !== null && field.value !== "").map((field) => (
            <div key={field.label} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{field.label}</div>
              <div className="mt-1 break-words text-sm font-medium text-slate-800">{field.value}</div>
            </div>
          ))}
        </div>
        {actions && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">{actions}</div>}
      </div>
    </Modal>
  );
}

