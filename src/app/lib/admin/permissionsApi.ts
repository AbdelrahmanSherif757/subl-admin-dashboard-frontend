import { api } from "../apiClient";

export interface PermissionDto {
  id: string;
  code: string;     // e.g. "USERS:READ"
  name: string;
  description: string | null;
  module: string;   // e.g. "USERS"
  action: string;   // e.g. "READ"
}

export function fetchAllPermissions(): Promise<PermissionDto[]> {
  return api.get<PermissionDto[]>("permissions");
}

export async function fetchRolePermissionCodes(roleId: string): Promise<string[]> {
  const res = await api.get<PermissionDto[]>(`roles/${roleId}/permissions`);
  return res.map(p => p.code);
}

export async function fetchRolePermissionIds(roleId: string): Promise<string[]> {
  const res = await api.get<PermissionDto[]>(`roles/${roleId}/permissions`);
  return res.map(p => p.id);
}

export function updateRolePermissions(roleId: string, permissionIds: string[]): Promise<void> {
  return api.put<void>(`roles/${roleId}/permissions`, { permissionIds });
}
