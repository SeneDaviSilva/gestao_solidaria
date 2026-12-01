"use server";

import { createAttendance as createAttendanceRecord } from "@/services/attendances";

type AttendanceInput = {
  beneficiary_id: string;
  type: string;
  description: string | null;
  amount_cents?: number;
};

export async function createAttendance(data: AttendanceInput) {
  return createAttendanceRecord(data);
}