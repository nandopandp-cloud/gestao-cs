CREATE TABLE "portfolio_managers" (
	"email" text PRIMARY KEY NOT NULL,
	"portfolio_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "portfolio_managers" ADD CONSTRAINT "portfolio_managers_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "portfolio_managers_portfolio_id_idx" ON "portfolio_managers" USING btree ("portfolio_id");--> statement-breakpoint
-- Leva o e-mail único de cada carteira para a nova tabela (que aceita vários por carteira).
INSERT INTO "portfolio_managers" ("email", "portfolio_id")
SELECT lower(trim("manager_email")), "id" FROM "portfolios"
WHERE "manager_email" IS NOT NULL AND trim("manager_email") <> ''
ON CONFLICT ("email") DO NOTHING;
