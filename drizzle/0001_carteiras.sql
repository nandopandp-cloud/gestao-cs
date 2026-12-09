CREATE TABLE "portfolios" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"manager_name" text,
	"manager_email" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portfolios_name_unique" UNIQUE("name"),
	CONSTRAINT "portfolios_manager_email_unique" UNIQUE("manager_email")
);
--> statement-breakpoint
INSERT INTO "portfolios" ("name", "manager_name", "manager_email", "sort_order") VALUES
	('Carteira 1', 'Amanda Glasser', 'amanda.glasser@jovensgenios.com', 1),
	('Carteira 2', 'Rayane Klem', 'rayaneklem@jovensgenios.com', 2),
	('Carteira 3', 'Rosana', NULL, 3)
ON CONFLICT ("name") DO NOTHING;--> statement-breakpoint
ALTER TABLE "activity_log" ADD COLUMN "portfolio_id" integer;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "portfolio_id" integer;--> statement-breakpoint
ALTER TABLE "collaborators" ADD COLUMN "portfolio_id" integer;--> statement-breakpoint
-- Registros criados antes das carteiras existirem ficam na Carteira 3 até serem revisados.
UPDATE "clients" SET "portfolio_id" = (SELECT "id" FROM "portfolios" WHERE "name" = 'Carteira 3') WHERE "portfolio_id" IS NULL;--> statement-breakpoint
UPDATE "collaborators" SET "portfolio_id" = (SELECT "id" FROM "portfolios" WHERE "name" = 'Carteira 3') WHERE "portfolio_id" IS NULL;--> statement-breakpoint
ALTER TABLE "clients" ALTER COLUMN "portfolio_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "collaborators" ALTER COLUMN "portfolio_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clients_portfolio_id_idx" ON "clients" ("portfolio_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "collaborators_portfolio_id_idx" ON "collaborators" ("portfolio_id");--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collaborators" ADD CONSTRAINT "collaborators_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE restrict ON UPDATE no action;