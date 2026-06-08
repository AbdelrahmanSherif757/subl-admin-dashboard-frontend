import { api } from "../apiClient";
import type { PagedResult } from "../types";
import type { AuditLog, AuditSeverity } from "../../data/mockData";

interface AuditLogListItemDto {
  id: string;
  userId: string | null;
  userEmail: string | null;
  actionName: string;
  entityType: string;
  entityName: string | null;
  description: string | null;
  timestamp: string;
}

interface AuditLogDetailDto {
  id: string;
  userEmail: string | null;
  actionName: string;
  severity: string; // info | warning | critical (computed by backend)
  entityType: string;
  entityName: string | null;
  oldValues: string | null;
  newValues: string | null;
  description: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  timestamp: string;
}

const CRITICAL_ACTIONS = new Set([
  "LoginFailed", "UserDeleted", "UserSuspended", "RoleDeleted", "AccountDeleted", "SystemError",
]);
const WARNING_ACTIONS = new Set([
  "PasswordChanged", "PasswordReset", "TwoFactorDisabled", "SessionRevoked", "AllSessionsRevoked",
  "UserDeactivated", "RoleDeactivated", "RolePermissionsUpdated", "AccountDeactivated",
  "ContactRemoved", "SensitiveDataViewed", "DataExported", "SettingsChanged",
]);

export function deriveSeverity(action: string): AuditSeverity {
  if (CRITICAL_ACTIONS.has(action)) return "critical";
  if (WARNING_ACTIONS.has(action)) return "warning";
  return "info";
}

function humanize(text: string): string {
  return text.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function formatTs(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toISOString().slice(0, 16).replace("T", " ");
}

function parseJson(value: string | null): Record<string, unknown> | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === "object" && parsed !== null ? parsed : { value: parsed };
  } catch {
    return { value };
  }
}

function toUiLog(dto: AuditLogListItemDto): AuditLog {
  return {
    id: dto.id,
    timestamp: formatTs(dto.timestamp),
    actor: dto.userEmail ?? "System",
    actorRole: "",
    action: humanize(dto.actionName),
    resource: dto.entityType,
    resourceId: dto.entityName ?? "",
    severity: deriveSeverity(dto.actionName),
    ip: "—",
    before: null,
    after: null,
  };
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  const res = await api.get<PagedResult<AuditLogListItemDto>>("audit-logs", {
    params: { pageNumber: 1, pageSize: 200, sortBy: "Timestamp", sortDirection: "desc" },
  });
  return res.items.map(toUiLog);
}

export interface AuditLogDetail {
  ip: string;
  severity: AuditSeverity;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  description: string | null;
}

export async function fetchAuditLogDetail(id: string): Promise<AuditLogDetail> {
  const d = await api.get<AuditLogDetailDto>(`audit-logs/${id}`);
  return {
    ip: d.ipAddress ?? "—",
    severity: (d.severity as AuditSeverity) ?? deriveSeverity(d.actionName),
    before: parseJson(d.oldValues),
    after: parseJson(d.newValues),
    description: d.description,
  };
}
