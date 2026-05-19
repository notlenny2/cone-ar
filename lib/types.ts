export type ReportType = "hear" | "near";

export interface Report {
  id: string;
  type: ReportType;
  lat: number;
  lng: number;
  loudness: number; // 1-5; "near" reports = 5
  createdAt: number;
  expiresAt: number;
}

export interface TruckEstimate {
  lat: number;
  lng: number;
  confidence: number; // 0-1, higher = tighter circle
  radiusMeters: number;
  reportCount: number;
}

export interface Store {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address?: string;
  website?: string;
  phone?: string;
  hours?: string;
  cuisine?: string;
}
