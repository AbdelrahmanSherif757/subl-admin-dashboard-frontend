import { api } from "../apiClient";
import type { PagedResult } from "../types";
import type { Role } from "../../data/mockData";

interface RoleListItemDto {
  id: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isActive: boolean;
  createdAt: string;
  userCount: number;
  permissionCount: number;
}

function toRole(dto: RoleListItemDto): Role {
  return {
    id: dto.id,
    name: dto.name,
    description: dto.description ?? "",
    userCount: dto.userCount,
    createdAt: new Date(dto.createdAt).toISOString().slice(0, 10),
    isSystem: dto.isSystemRole,
    // We only know the count from the list endpoint; fill an array so the
    // existing `permissions.length` display stays correct.
    permissions: Array(dto.permissionCount).fill("granted"),
  };
}

export async function fetchRoles(): Promise<Role[]> {
  const res = await api.get<PagedResult<RoleListItemDto>>("roles", {
    params: { pageNumber: 1, pageSize: 100, sortBy: "Name", sortDirection: "asc" },
  });
  return res.items.map(toRole);
}

export function createRole(name: string, description: string): Promise<{ id: string }> {
  return api.post<{ id: string }>("roles", { name, description });
}

export function deleteRole(id: string): Promise<void> {
  return api.del<void>(`roles/${id}`);
}
