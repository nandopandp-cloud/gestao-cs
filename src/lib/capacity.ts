/**
 * Regras de capacidade e governança do time de CS.
 * Módulo puro (sem acesso a banco), usado tanto no servidor quanto no navegador.
 */

export type Zone = "verde" | "amarela" | "vermelha";

export type Settings = {
  hoursPerDay: number;
  daysPerWeek: number;
  weeksPerMonth: number;
  greenMax: number;
  yellowMax: number;
};

export type Cluster = {
  id: number;
  name: string;
  weeklyHours: number;
  color: string;
  sortOrder: number;
};

export type Collaborator = {
  id: string;
  portfolioId: number;
  name: string;
  email: string | null;
  role: string;
  hoursPerDay: number;
  daysPerWeek: number;
  /** URL da foto (/api/avatar/…) ou null. */
  avatarUrl: string | null;
};

export type Client = {
  id: string;
  portfolioId: number;
  name: string;
  clusterId: number;
  collaboratorId: string | null;
  weeklyHoursOverride: number | null;
  subportfolio: string | null;
  notes: string | null;
};

export type CollaboratorStats = Collaborator & {
  capacity: number;
  allocated: number;
  utilization: number;
  zone: Zone;
  /** Horas livres até 100%. Negativo = excedente. */
  available: number;
  /** Horas livres até o teto da Zona Verde. */
  greenRoom: number;
  clientCount: number;
  clusterCounts: Record<number, number>;
};

export type ClusterStats = Cluster & {
  monthlyHours: number;
  clientCount: number;
  totalWeeklyHours: number;
  share: number;
  /** Quantos clientes deste cluster cabem em uma colaboradora até 100%. */
  fitMax: number;
  /** Quantos clientes deste cluster cabem em uma colaboradora na Zona Verde. */
  fitHealthy: number;
};

export type TeamStats = {
  clientCount: number;
  unassignedCount: number;
  unassignedHours: number;
  demand: number;
  demandMonthly: number;
  allocated: number;
  capacity: number;
  capacityMonthly: number;
  utilization: number;
  zone: Zone;
  standardCapacity: number;
  headcount: number;
  /** Colaboradoras necessárias operando a 100%. */
  headcountMax: number;
  /** Colaboradoras necessárias operando na Zona Verde. */
  headcountHealthy: number;
  /** headcountHealthy - headcount (positivo = faltam pessoas). */
  gap: number;
  zoneCounts: Record<Zone, number>;
};

export type Snapshot = {
  settings: Settings;
  clusters: ClusterStats[];
  collaborators: CollaboratorStats[];
  clients: Client[];
  team: TeamStats;
};

const EPS = 1e-9;
const round2 = (n: number) => Math.round(n * 100) / 100;

export const DEFAULT_SETTINGS: Settings = {
  hoursPerDay: 8,
  daysPerWeek: 5,
  weeksPerMonth: 4,
  greenMax: 85,
  yellowMax: 100,
};

export function zoneFor(utilization: number, s: Pick<Settings, "greenMax" | "yellowMax">): Zone {
  const u = round2(utilization);
  if (u <= s.greenMax) return "verde";
  if (u <= s.yellowMax) return "amarela";
  return "vermelha";
}

export function weeklyCapacity(c: Pick<Collaborator, "hoursPerDay" | "daysPerWeek">): number {
  return c.hoursPerDay * c.daysPerWeek;
}

export function clientHours(client: Pick<Client, "clusterId" | "weeklyHoursOverride">, clusterById: Map<number, Cluster>): number {
  if (client.weeklyHoursOverride != null) return client.weeklyHoursOverride;
  return clusterById.get(client.clusterId)?.weeklyHours ?? 0;
}

export function utilizationOf(allocated: number, capacity: number): number {
  if (capacity <= 0) return allocated > 0 ? Infinity : 0;
  return (allocated * 100) / capacity;
}

export function buildSnapshot(input: {
  settings: Settings;
  clusters: Cluster[];
  collaborators: Collaborator[];
  clients: Client[];
}): Snapshot {
  const { settings } = input;
  const clusters = [...input.clusters].sort((a, b) => a.sortOrder - b.sortOrder || a.weeklyHours - b.weeklyHours);
  const clusterById = new Map(clusters.map((c) => [c.id, c]));
  const standardCapacity = settings.hoursPerDay * settings.daysPerWeek;
  const healthyCapacity = (standardCapacity * settings.greenMax) / 100;

  const collaborators: CollaboratorStats[] = input.collaborators.map((col) => {
    const own = input.clients.filter((cl) => cl.collaboratorId === col.id);
    const capacity = weeklyCapacity(col);
    const allocated = own.reduce((sum, cl) => sum + clientHours(cl, clusterById), 0);
    const utilization = utilizationOf(allocated, capacity);
    const clusterCounts: Record<number, number> = {};
    for (const cl of own) clusterCounts[cl.clusterId] = (clusterCounts[cl.clusterId] ?? 0) + 1;
    return {
      ...col,
      capacity,
      allocated,
      utilization,
      zone: zoneFor(utilization, settings),
      available: capacity - allocated,
      greenRoom: (capacity * settings.greenMax) / 100 - allocated,
      clientCount: own.length,
      clusterCounts,
    };
  });

  const demand = input.clients.reduce((sum, cl) => sum + clientHours(cl, clusterById), 0);
  const assignedIds = new Set(input.collaborators.map((c) => c.id));
  const unassigned = input.clients.filter((cl) => !cl.collaboratorId || !assignedIds.has(cl.collaboratorId));
  const unassignedHours = unassigned.reduce((sum, cl) => sum + clientHours(cl, clusterById), 0);
  const capacity = collaborators.reduce((sum, c) => sum + c.capacity, 0);
  const utilization = utilizationOf(demand, capacity);

  const clusterStats: ClusterStats[] = clusters.map((cluster) => {
    const own = input.clients.filter((cl) => cl.clusterId === cluster.id);
    const totalWeeklyHours = own.reduce((sum, cl) => sum + clientHours(cl, clusterById), 0);
    return {
      ...cluster,
      monthlyHours: cluster.weeklyHours * settings.weeksPerMonth,
      clientCount: own.length,
      totalWeeklyHours,
      share: demand > 0 ? (totalWeeklyHours * 100) / demand : 0,
      fitMax: cluster.weeklyHours > 0 ? Math.floor(standardCapacity / cluster.weeklyHours + EPS) : 0,
      fitHealthy: cluster.weeklyHours > 0 ? Math.floor(healthyCapacity / cluster.weeklyHours + EPS) : 0,
    };
  });

  const headcountMax = standardCapacity > 0 ? Math.ceil(demand / standardCapacity - EPS) : 0;
  const headcountHealthy = healthyCapacity > 0 ? Math.ceil(demand / healthyCapacity - EPS) : 0;
  const zoneCounts: Record<Zone, number> = { verde: 0, amarela: 0, vermelha: 0 };
  for (const c of collaborators) zoneCounts[c.zone]++;

  return {
    settings,
    clusters: clusterStats,
    collaborators,
    clients: input.clients,
    team: {
      clientCount: input.clients.length,
      unassignedCount: unassigned.length,
      unassignedHours,
      demand,
      demandMonthly: demand * settings.weeksPerMonth,
      allocated: demand - unassignedHours,
      capacity,
      capacityMonthly: capacity * settings.weeksPerMonth,
      utilization,
      zone: zoneFor(utilization, settings),
      standardCapacity,
      headcount: collaborators.length,
      headcountMax,
      headcountHealthy,
      gap: headcountHealthy - collaborators.length,
      zoneCounts,
    },
  };
}

/**
 * Distribuição gulosa: cada cliente (maior carga primeiro) vai para a colaboradora
 * com mais folga, desde que ela continue na Zona Verde depois de recebê-lo.
 * Retorna as atribuições e os clientes que não couberam sem sair da Zona Verde.
 */
export function planDistribution(
  pending: { id: string; hours: number }[],
  team: { id: string; capacity: number; allocated: number }[],
  greenMax: number,
): { assignments: { clientId: string; collaboratorId: string }[]; leftover: string[]; load: Map<string, number> } {
  const load = new Map(team.map((t) => [t.id, t.allocated]));
  const limit = new Map(team.map((t) => [t.id, (t.capacity * greenMax) / 100]));
  const assignments: { clientId: string; collaboratorId: string }[] = [];
  const leftover: string[] = [];

  for (const item of [...pending].sort((a, b) => b.hours - a.hours)) {
    let best: string | null = null;
    let bestRoom = -Infinity;
    for (const t of team) {
      const room = limit.get(t.id)! - load.get(t.id)!;
      if (room + EPS >= item.hours && room > bestRoom) {
        best = t.id;
        bestRoom = room;
      }
    }
    if (best) {
      load.set(best, load.get(best)! + item.hours);
      assignments.push({ clientId: item.id, collaboratorId: best });
    } else {
      leftover.push(item.id);
    }
  }
  return { assignments, leftover, load };
}

export const ZONE_META: Record<Zone, { label: string; short: string; action: string }> = {
  verde: {
    label: "Zona Verde",
    short: "Verde",
    action: "Absorve novos contratos e pilotos enviados pelo Diretor.",
  },
  amarela: {
    label: "Zona Amarela",
    short: "Amarela",
    action: "Redistribuição interna entre subcarteiras.",
  },
  vermelha: {
    label: "Zona Vermelha",
    short: "Vermelha",
    action: "Business case para reforço do time (consultora ou analista de apoio).",
  },
};

export function zoneRule(zone: Zone, s: Pick<Settings, "greenMax" | "yellowMax">): string {
  if (zone === "verde") return `≤ ${fmtNum(s.greenMax)}%`;
  if (zone === "amarela") return `${fmtNum(s.greenMax + 1)}% – ${fmtNum(s.yellowMax)}%`;
  return `> ${fmtNum(s.yellowMax)}%`;
}

export function fmtNum(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return "∞";
  return n.toLocaleString("pt-BR", { maximumFractionDigits: digits });
}

export function fmtHours(n: number): string {
  return `${fmtNum(n)}h`;
}

export function fmtPct(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return `${fmtNum(n, n < 10 ? 1 : 0)}%`;
}
