"use client";

import clsx from "clsx";
import { useTransition } from "react";
import { assignClient } from "@/app/actions";
import { type CollaboratorStats, fmtPct, utilizationOf, zoneFor, type Settings } from "@/lib/capacity";
import { useToast } from "./toast";

const ZONE_EMOJI = { verde: "🟢", amarela: "🟡", vermelha: "🔴" } as const;

/** Select de responsável que mostra, para cada opção, como ficaria a utilização após receber o cliente. */
export function ReassignSelect({
  clientId,
  currentId,
  hours,
  collaborators,
  settings,
  className,
}: {
  clientId: string;
  currentId: string | null;
  hours: number;
  collaborators: CollaboratorStats[];
  settings: Settings;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const toast = useToast();

  return (
    <select
      aria-label="Responsável"
      value={currentId ?? ""}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value || null;
        start(async () => {
          toast.result(await assignClient(clientId, next));
        });
      }}
      className={clsx(
        "input py-1.5 pl-3 pr-9 text-xs font-semibold",
        !currentId && "border-amber-300 bg-amber-50 text-amber-800",
        pending && "animate-pulse",
        className,
      )}
    >
      <option value="">— Sem responsável —</option>
      {collaborators.map((c) => {
        const isCurrent = c.id === currentId;
        const after = isCurrent ? c.utilization : utilizationOf(c.allocated + hours, c.capacity);
        const zone = zoneFor(after, settings);
        return (
          <option key={c.id} value={c.id}>
            {c.name} {isCurrent ? `· ${fmtPct(c.utilization)}` : `→ ${fmtPct(after)} ${ZONE_EMOJI[zone]}`}
          </option>
        );
      })}
    </select>
  );
}
