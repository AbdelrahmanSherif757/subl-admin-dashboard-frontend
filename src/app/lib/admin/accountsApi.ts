import { api } from "../apiClient";
import type { PagedResult } from "../types";
import type { Account, Contact } from "../../data/mockData";

interface AccountListItemDto {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  isActive: boolean;
  createdAt: string;
  contactCount: number;
}

interface AccountContactDto {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string | null;
  isPrimaryContact: boolean;
  isActive: boolean;
}

// The backend Accounts module is organizational (no billing), so plan / MRR /
// renewal don't exist here — they're surfaced as neutral placeholders.
function toAccount(dto: AccountListItemDto): Account {
  return {
    id: dto.id,
    name: dto.name,
    plan: "—" as Account["plan"],
    status: dto.isActive ? "Active" : "Suspended",
    userCount: dto.contactCount,
    createdAt: new Date(dto.createdAt).toISOString().slice(0, 10),
    renewalDate: "—",
    contacts: [],
    industry: dto.industry ?? "—",
    mrr: 0,
  };
}

export async function fetchAccounts(): Promise<Account[]> {
  const res = await api.get<PagedResult<AccountListItemDto>>("accounts", {
    params: { pageNumber: 1, pageSize: 100, sortBy: "Name", sortDirection: "asc" },
  });
  return res.items.map(toAccount);
}

export async function fetchAccountContacts(accountId: string): Promise<Contact[]> {
  const res = await api.get<AccountContactDto[]>(`accounts/${accountId}/contacts`);
  return res.map(c => ({
    name: `${c.firstName} ${c.lastName}`.trim() || c.email,
    email: c.email,
    role: c.role ?? "—",
    phone: "",
  }));
}
