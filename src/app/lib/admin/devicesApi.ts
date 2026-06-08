import { api } from "../apiClient";
import type { Device } from "../../data/mockData";

interface DeviceAdminDto {
  id: string;
  deviceName: string;
  userId: string;
  userEmail: string | null;
  department: string;
  platform: string;
  osVersion: string | null;
  agentVersion: string | null;
  lastIpAddress: string | null;
  isActive: boolean;
  lastSeenAt: string | null;
  createdAt: string;
  revokedAt: string | null;
  stressSignal: string;
}

function fmt(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toISOString().slice(0, 10);
}

function toDevice(dto: DeviceAdminDto): Device {
  const status: Device["status"] = dto.revokedAt
    ? "Revoked"
    : dto.isActive
      ? "Active"
      : "Offline";

  return {
    id: dto.id,
    hostname: dto.deviceName,
    userId: dto.userId,
    userName: dto.userEmail ?? "—",
    department: dto.department,
    os: dto.osVersion ?? dto.platform,
    agentVersion: dto.agentVersion ?? "—",
    ip: dto.lastIpAddress ?? "—",
    status,
    lastSeen: fmt(dto.lastSeenAt),
    enrolledAt: fmt(dto.createdAt),
    stressSignal: (dto.stressSignal as Device["stressSignal"]) ?? "low",
  };
}

export async function fetchDevices(): Promise<Device[]> {
  const res = await api.get<DeviceAdminDto[]>("admin/devices");
  return res.map(toDevice);
}

export function revokeDevice(id: string): Promise<void> {
  return api.del<void>(`admin/devices/${id}`);
}
