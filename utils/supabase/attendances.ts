export interface Attendance {
  id: string;
  beneficiary_id: string;
  type: string;
  description: string | null;
  amount_cents: number;
  date: string;
  created_at: string;
  created_by_name: string | null;
  beneficiaries?: { name: string };
}