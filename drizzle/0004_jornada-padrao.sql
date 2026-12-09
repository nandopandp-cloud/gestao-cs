-- A jornada passa a ser a padrão do time para todas as colaboradoras.
UPDATE "collaborators" SET
  "hours_per_day" = (SELECT "hours_per_day" FROM "settings" WHERE "id" = 1),
  "days_per_week" = (SELECT "days_per_week" FROM "settings" WHERE "id" = 1)
WHERE EXISTS (SELECT 1 FROM "settings" WHERE "id" = 1);
