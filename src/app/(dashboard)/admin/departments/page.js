"use client";
import React, { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { Building2, Plus, Phone, CheckCircle2, Pencil, Power, Eye } from "lucide-react";
import { ProfilePreviewModal } from "@/components/shared/profile-preview-modal";

export default function DepartmentsPage() {
  const [data, setData] = useState({ departments: [], units: [], rooms: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [form, setForm] = useState({
    name: "",
    code: "",
    type: "CLINICAL",
    description: "",
    headOfDepartment: "",
    phoneExtension: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const visibleDepartments = data.departments.slice((page - 1) * pageSize, page * pageSize);

  const fetchDepts = async () => {
    try {
      const res = await fetch("/api/admin/departments");
      const d = await res.json();
      setData(d);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDepts();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setIsModalOpen(false);
        setForm({
          name: "",
          code: "",
          type: "CLINICAL",
          description: "",
          headOfDepartment: "",
          phoneExtension: "",
        });
        fetchDepts();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEdit = (department) => {
    setEditingDepartment(department);
    setForm({ name: department.name || "", code: department.code || "", type: department.type || "CLINICAL", description: department.description || "", headOfDepartment: department.headOfDepartment || "", phoneExtension: department.phoneExtension || "" });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/admin/departments", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, id: editingDepartment.id, isActive: editingDepartment.isActive }) });
      if (!res.ok) throw new Error((await res.json()).error || "Unable to update department");
      setIsModalOpen(false);
      setEditingDepartment(null);
      fetchDepts();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleDepartment = async (department) => {
    const nextActive = !department.isActive;
    if (!window.confirm(`${nextActive ? "Activate" : "Deactivate"} ${department.name}?`)) return;
    try {
      const res = await fetch("/api/admin/departments", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...department, id: department.id, isActive: nextActive }) });
      if (!res.ok) throw new Error((await res.json()).error || "Unable to change department status");
      fetchDepts();
    } catch (err) {
      window.alert(err.message);
    }
  };

  const typeVariants = {
    CLINICAL: "teal",
    DIAGNOSTIC: "purple",
    PHARMACY: "success",
    ADMINISTRATIVE: "default",
    SUPPORT: "info",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Departments, Units & Consultation Rooms
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Clinical specialties, diagnostic laboratories, inpatient wards, and administrative wings
          </p>
        </div>
        <Button size="sm" onClick={() => { setEditingDepartment(null); setIsModalOpen(true); }} className="gap-1.5">
          <Plus className="w-4 h-4" /> Add Department
        </Button>
      </div>

      {/* Departments Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Hospital Master Departments ({data.departments.length})</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Department Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Head of Department (HOD)</TableHead>
                <TableHead>Extension</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleDepartments.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell className="font-mono font-bold text-teal-800 text-xs">
                    {dept.code}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-slate-900">{dept.name}</div>
                    <div className="text-xs text-slate-500">{dept.description}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={typeVariants[dept.type] || "default"}>
                      {dept.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-700">
                    {dept.headOfDepartment || "Not Assigned"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-500">
                    {dept.phoneExtension || "-"}
                  </TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${dept.isActive ? "text-emerald-700" : "text-slate-400"}`}>
                      <CheckCircle2 className="w-3.5 h-3.5" /> {dept.isActive ? "Active" : "Inactive"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right"><div className="flex justify-end gap-1"><button type="button" onClick={() => setSelectedDepartment(dept)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Eye className="h-3 w-3" /> View</button><button type="button" onClick={() => openEdit(dept)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="h-3 w-3" /> Edit</button><button type="button" onClick={() => toggleDepartment(dept)} className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold ${dept.isActive ? "border-red-200 text-red-700 hover:bg-red-50" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}><Power className="h-3 w-3" /> {dept.isActive ? "Deactivate" : "Activate"}</button></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} pageSize={pageSize} total={data.departments.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
        </CardContent>
      </Card>

      {/* Units and Consultation Rooms Mapping Preview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Sub-Speciality Units ({data.units.length})</CardTitle>
            <CardDescription>Specialized intensive care and clinical subunits</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.units.map((u) => (
              <div
                key={u.id}
                className="p-2.5 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">{u.name}</span>
                  <span className="font-mono text-teal-700 ml-2">({u.code})</span>
                </div>
                <Badge variant="teal">Operational</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>OPD Consultation Rooms ({data.rooms.length})</CardTitle>
            <CardDescription>Physical outpatient examination chambers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.rooms.map((r) => (
              <div
                key={r.id}
                className="p-2.5 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">{r.roomNumber}</span>
                  <span className="text-slate-500 ml-2">
                    {r.floor} • {r.wing}
                  </span>
                </div>
                <Badge variant="default">Available</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Add Department Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDepartment ? "Edit Hospital Department" : "Add Hospital Department"}
        description="Register a new clinical, diagnostic or operational department"
      >
        <form onSubmit={editingDepartment ? handleSave : handleCreate} className="space-y-4">
          <Input
            label="Department Name"
            placeholder="e.g. Nephrology & Renal Care"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Code"
              placeholder="e.g. NEPH"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
            <Select
              label="Category"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option value="CLINICAL">Clinical</option>
              <option value="DIAGNOSTIC">Diagnostic</option>
              <option value="PHARMACY">Pharmacy</option>
              <option value="ADMINISTRATIVE">Administrative</option>
              <option value="SUPPORT">Support</option>
            </Select>
          </div>
          <Input
            label="Head of Department (HOD)"
            placeholder="e.g. Dr. Rajesh Gupta"
            value={form.headOfDepartment}
            onChange={(e) => setForm({ ...form, headOfDepartment: e.target.value })}
          />
          <Input
            label="Phone Extension"
            placeholder="e.g. 108"
            value={form.phoneExtension}
            onChange={(e) => setForm({ ...form, phoneExtension: e.target.value })}
          />
          <Input
            label="Description"
            placeholder="Scope of medical services offered"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              {editingDepartment ? "Save Department" : "Create Department"}
            </Button>
          </div>
        </form>
      </Modal>
      <ProfilePreviewModal
        open={!!selectedDepartment}
        onClose={() => setSelectedDepartment(null)}
        title={selectedDepartment?.name}
        subtitle={selectedDepartment ? `${selectedDepartment.code} · ${selectedDepartment.type}` : ""}
        initials={selectedDepartment?.code?.slice(0, 2)}
        badge={{ label: selectedDepartment?.isActive ? "Active" : "Inactive", variant: selectedDepartment?.isActive ? "success" : "default" }}
        fields={selectedDepartment ? [
          { label: "Department code", value: selectedDepartment.code },
          { label: "Category", value: selectedDepartment.type },
          { label: "Head of department", value: selectedDepartment.headOfDepartment },
          { label: "Phone extension", value: selectedDepartment.phoneExtension },
          { label: "Description", value: selectedDepartment.description },
        ] : []}
        actions={selectedDepartment && <button type="button" onClick={() => { setSelectedDepartment(null); openEdit(selectedDepartment); }} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Edit department</button>}
      />
    </div>
  );
}

