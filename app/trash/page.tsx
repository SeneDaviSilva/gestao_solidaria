import { Suspense } from "react";
import { TrashClient } from "@/components/TrashClient";
import { getTrashItems } from "@/services/trash";
import { canCurrentUserManageAttendances } from "@/utils/supabase/permissions";

export default function TrashPage() {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-zinc-500">Carregando lixeira...</p>
      }
    >
      <TrashContent />
    </Suspense>
  );
}

async function TrashContent() {
  const [trashItems, canManage] = await Promise.all([
    getTrashItems(),
    canCurrentUserManageAttendances(),
  ]);
  return <TrashClient canManage={canManage} initialTrash={trashItems} />;
}