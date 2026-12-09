/** Cargos disponíveis para as colaboradoras do time de CS. */
export const ROLES = [
  "Consultora Jr",
  "Consultora Pleno",
  "Consultora Sênior",
  "Assistente Jr",
  "Assistente Pleno",
  "Assistente Sênior",
  "Analista Jr",
  "Analista Pleno",
  "Analista Sênior",
] as const;

export type RoleName = (typeof ROLES)[number];

export const ROLE_GROUPS: { label: string; roles: RoleName[] }[] = [
  { label: "Consultora", roles: ["Consultora Jr", "Consultora Pleno", "Consultora Sênior"] },
  { label: "Assistente", roles: ["Assistente Jr", "Assistente Pleno", "Assistente Sênior"] },
  { label: "Analista", roles: ["Analista Jr", "Analista Pleno", "Analista Sênior"] },
];
