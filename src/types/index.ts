export type Plan = "free" | "paid";
export type SessionStatus = "active" | "ended";
export type Role = "host" | "guest";

export interface Session {
  id: string;
  hostUid: string;
  status: SessionStatus;
  plan: Plan;
  createdAt: Date;
}

export interface Participant {
  id: string;
  role: Role;
  nickname?: string;
  lat: number | null;
  lng: number | null;
  active: boolean;
  updatedAt: Date;
}

export const FREE_PLAN_GUEST_LIMIT = 2;
export const PAID_PLAN_GUEST_LIMIT = 10;
