import { createClient } from "@/utils/supabase/server";

export async function canCurrentUserManageAttendances(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  const email = user?.email?.trim().toLowerCase();
  if (authError || !email) {
    return false;
  }

  const { data, error } = await supabase
    .from("attendance_authorized_emails")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (error) {
    return false;
  }

  return Boolean(data);
}