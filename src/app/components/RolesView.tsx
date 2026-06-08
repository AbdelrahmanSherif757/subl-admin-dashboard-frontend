import { useState, useMemo, useEffect } from "react";
import { Plus, Shield, Trash2, Lock, Check, Users } from "lucide-react";
import { ALL_PERMISSIONS, type Role } from "../data/mockData";
import { StatusBadge } from "./shared/StatusBadge";
import { Pagination } from "./shared/Pagination";
import { Modal, ConfirmDanger, Field, Input, Textarea } from "./shared/Modal";
import type { ToastType } from "./shared/Toast";
import { fetchRoles, createRole, deleteRole } from "../lib/admin/rolesApi";
import { fetchAllPermissions, fetchRolePermissionIds, updateRolePermissions, type PermissionDto } from "../lib/admin/permissionsApi";
import { ApiError } from "../lib/apiClient";

const PAGE_SIZE = 8;

interface Props { showToast: (msg: string, type?: ToastType) => void; }

function ManagePermissionsModal({ role, isOpen, onClose, onSaved }: { role: Role; isOpen: boolean; onClose: () => void; onSaved: () => void }) {
  const [catalog, setCatalog] = useState<PermissionDto[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readOnly = role.isSystem;

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAllPermissions(), fetchRolePermissionIds(role.id)])
      .then(([perms, ids]) => {
        if (cancelled) return;
        setCatalog(perms);
        setSelected(new Set(ids));
      })
      .catch(err => { if (!cancelled) setError(err instanceof ApiError ? err.displayMessage : "Couldn't load permissions."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [role.id]);

  function toggle(id: string) {
    if (readOnly) return;
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await updateRolePermissions(role.id, [...selected]);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : "Couldn't save permissions.");
      setSaving(false);
    }
  }

  const groups: Record<string, PermissionDto[]> = {};
  catalog.forEach(p => {
    const key = p.module || "OTHER";
    if (!groups[key]) groups[key] = [];
    groups[key].push(p);
  });

  const isAll = catalog.length > 0 && selected.size === catalog.length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Permissions: ${role.name}`} subtitle={readOnly ? "System role — read only" : "Click to grant or revoke access"} size="lg"
      icon={<Lock size={17} className="text-blue-600" />}
      footer={
        <>
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors" style={{ fontSize: "0.875rem", fontWeight: 500 }}>{readOnly ? "Close" : "Cancel"}</button>
          {!readOnly && (
            <button onClick={save} disabled={saving || loading}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-60"
              style={{ fontSize: "0.875rem", fontWeight: 600 }}>{saving ? "Saving…" : "Save Permissions"}</button>
          )}
        </>
      }
    >
      {loading ? (
        <div className="py-12 flex justify-center"><span className="w-7 h-7 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" /></div>
      ) : (
        <>
          {error && (
            <div className="mb-4 rounded-xl px-3.5 py-2.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400" style={{ fontSize: "0.8rem" }}>{error}</div>
          )}
          <div className="mb-4 flex items-center justify-between">
            <p className="text-slate-500 dark:text-slate-400" style={{ fontSize: "0.78rem" }}>{selected.size} of {catalog.length} permissions granted</p>
            {!readOnly && (
              <button onClick={() => setSelected(isAll ? new Set() : new Set(catalog.map(p => p.id)))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                style={{ fontSize: "0.75rem" }}>
                {isAll ? "Deselect All" : "Select All"}
              </button>
            )}
          </div>
          <div className="space-y-5">
            {Object.entries(groups).map(([module, perms]) => (
              <div key={module}>
                <p className="text-slate-700 dark:text-slate-200 mb-2 uppercase tracking-wide" style={{ fontSize: "0.7rem", fontWeight: 700 }}>{module}</p>
                <div className="grid grid-cols-2 gap-2">
                  {perms.map(p => {
                    const isChecked = selected.has(p.id);
                    return (
                      <label key={p.id} onClick={() => toggle(p.id)}
                        className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${readOnly ? "cursor-default" : "cursor-pointer"} ${isChecked ? "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800" : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"}`}>
                        <div className={`w-4 h-4 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${isChecked ? "bg-blue-600 border-blue-600" : "border-slate-300 dark:border-slate-600"}`}>
                          {isChecked && <Check size={10} className="text-white" />}
                        </div>
                        <span className={`font-mono ${isChecked ? "text-blue-700 dark:text-blue-300" : "text-slate-600 dark:text-slate-300"}`} style={{ fontSize: "0.74rem", fontWeight: isChecked ? 600 : 400 }}>{p.code}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}

function AddRoleModal({ isOpen, onClose, onSave }: { isOpen: boolean; onClose: () => void; onSave: (r: Role) => void }) {
  const [form, setForm] = useState({ name: "", description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Role name is required";
    if (!form.description.trim()) e.description = "Description is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSave() {
    if (!validate()) return;
    const newRole: Role = {
      id: `r-${Date.now()}`, name: form.name, description: form.description,
      userCount: 0, createdAt: "2026-05-25", isSystem: false, permissions: [],
    };
    onSave(newRole);
    setForm({ name: "", description: "" });
    setErrors({});
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Role" size="md"
      icon={<Plus size={17} className="text-blue-600" />}
      footer={
        <>
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors" style={{ fontSize: "0.875rem", fontWeight: 500 }}>Cancel</button>
          <button onClick={handleSave} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm" style={{ fontSize: "0.875rem", fontWeight: 600 }}>Create Role</button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Role Name" required error={errors.name}><Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Compliance Auditor" /></Field>
        <Field label="Description" required error={errors.description}><Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={3} placeholder="Describe the purpose and scope of this role…" /></Field>
      </div>
    </Modal>
  );
}

export function RolesView({ showToast }: Props) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [permTarget, setPermTarget] = useState<Role | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  async function reload() {
    try {
      setRoles(await fetchRoles());
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : "Couldn't load roles.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void reload(); }, []);

  async function handleCreate(name: string, description: string) {
    await createRole(name, description);
    await reload();
  }

  async function handleDelete(role: Role) {
    try {
      await deleteRole(role.id);
      await reload();
      showToast(`Role "${role.name}" deleted`, "error");
    } catch (err) {
      showToast(err instanceof ApiError ? err.displayMessage : "Couldn't delete role", "error");
    }
  }

  const paginated = useMemo(() => roles.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE), [roles, currentPage]);

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <span className="w-8 h-8 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-12 text-center">
        <p className="text-red-500" style={{ fontSize: "0.9rem" }}>{error}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-7">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="w-1 h-5 rounded-full bg-blue-600 inline-block flex-shrink-0" />
            <h2 className="text-slate-800 dark:text-slate-100" style={{ fontSize: "1.2rem", fontWeight: 700 }}>Roles</h2>
          </div>
          <p className="text-slate-500 dark:text-slate-400 ml-3.5" style={{ fontSize: "0.82rem" }}>{roles.length} roles defined — manage access control</p>
        </div>
        <button onClick={() => setAddOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-sm shadow-blue-200 flex-shrink-0"
          style={{ fontSize: "0.875rem", fontWeight: 600 }}>
          <Plus size={16} /> Create Role
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                {["Role", "Description", "Users", "Permissions", "Type", "Created", ""].map(h => (
                  <th key={h} className="text-left px-5 py-3.5" style={{ fontSize: "0.65rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.08em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {paginated.map(role => (
                <tr key={role.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${role.isSystem ? "bg-blue-50 dark:bg-blue-900/30" : "bg-slate-50 dark:bg-slate-800"}`}>
                        <Shield size={16} className={role.isSystem ? "text-blue-500 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"} />
                      </div>
                      <div>
                        <p className="text-slate-800 dark:text-slate-100" style={{ fontSize: "0.875rem", fontWeight: 600 }}>{role.name}</p>
                        {role.isSystem && <p className="text-blue-500 dark:text-blue-400" style={{ fontSize: "0.68rem", fontWeight: 600 }}>SYSTEM</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-slate-600 dark:text-slate-300 max-w-xs" style={{ fontSize: "0.82rem" }}>{role.description}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <Users size={13} className="text-slate-400 dark:text-slate-500" />
                      <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>{role.userCount}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    {role.permissions.includes("*") ? (
                      <span className="px-2.5 py-1 rounded-full bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-800" style={{ fontSize: "0.72rem", fontWeight: 700 }}>All (*)</span>
                    ) : (
                      <span className="text-slate-600 dark:text-slate-300" style={{ fontSize: "0.82rem", fontWeight: 600 }}>{role.permissions.length} granted</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={role.isSystem ? "Active" : "Trial"} size="sm" />
                  </td>
                  <td className="px-5 py-4 text-slate-500 dark:text-slate-400" style={{ fontSize: "0.78rem" }}>{role.createdAt}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setPermTarget(role)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                        style={{ fontSize: "0.75rem", fontWeight: 600 }}>
                        <Lock size={12} /> Manage
                      </button>
                      {!role.isSystem && (
                        <button onClick={() => setDeleteTarget(role)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 dark:hover:text-red-400 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination total={roles.length} pageSize={PAGE_SIZE} currentPage={currentPage} onPageChange={setCurrentPage} />
      </div>

      {permTarget && (
        <ManagePermissionsModal role={permTarget} isOpen={true} onClose={() => setPermTarget(null)}
          onSaved={() => { setPermTarget(null); void reload(); showToast("Permissions updated", "success"); }} />
      )}

      <ConfirmDanger isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)}
        title="Delete Role"
        description={`Delete the "${deleteTarget?.name}" role? Users with this role will lose associated permissions. This cannot be undone.`}
        confirmLabel="Delete Role"
        onConfirm={() => {
          if (deleteTarget) { void handleDelete(deleteTarget); }
          setDeleteTarget(null);
        }} />

      <AddRoleModal isOpen={addOpen} onClose={() => setAddOpen(false)}
        onSave={async r => {
          try {
            await handleCreate(r.name, r.description);
            setAddOpen(false);
            showToast(`Role "${r.name}" created`, "success");
          } catch (err) {
            showToast(err instanceof ApiError ? err.displayMessage : "Couldn't create role", "error");
          }
        }} />
    </div>
  );
}
