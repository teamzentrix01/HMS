"use client";

import React from "react";

export function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = total ? (safePage - 1) * pageSize + 1 : 0;
  const end = Math.min(safePage * pageSize, total);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <span>Showing {start}–{end} of {total} records</span>
      <div className="flex items-center gap-2">
        <label htmlFor="pagination-page-size">Rows</label>
        <select id="pagination-page-size" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} className="h-8 rounded-md border border-slate-300 bg-white px-2">
          {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
        <button type="button" disabled={safePage <= 1} onClick={() => onPageChange(1)} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">First</button>
        <button type="button" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">Prev</button>
        <span className="min-w-16 text-center">{total ? `${safePage} / ${totalPages}` : "0 / 0"}</span>
        <button type="button" disabled={safePage >= totalPages} onClick={() => onPageChange(safePage + 1)} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">Next</button>
        <button type="button" disabled={safePage >= totalPages} onClick={() => onPageChange(totalPages)} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">Last</button>
      </div>
    </div>
  );
}

