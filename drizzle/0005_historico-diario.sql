CREATE TABLE "collaborator_daily" (
	"day" date NOT NULL,
	"collaborator_id" uuid NOT NULL,
	"portfolio_id" integer NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"clients" integer NOT NULL,
	"allocated_hours" double precision NOT NULL,
	"capacity_hours" double precision NOT NULL,
	CONSTRAINT "collaborator_daily_day_collaborator_id_pk" PRIMARY KEY("day","collaborator_id")
);
--> statement-breakpoint
CREATE TABLE "portfolio_daily" (
	"day" date NOT NULL,
	"portfolio_id" integer NOT NULL,
	"clients" integer NOT NULL,
	"assigned_clients" integer NOT NULL,
	"demand_hours" double precision NOT NULL,
	"headcount" integer NOT NULL,
	"capacity_hours" double precision NOT NULL,
	"headcount_healthy" integer NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portfolio_daily_day_portfolio_id_pk" PRIMARY KEY("day","portfolio_id")
);
--> statement-breakpoint
ALTER TABLE "collaborator_daily" ADD CONSTRAINT "collaborator_daily_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_daily" ADD CONSTRAINT "portfolio_daily_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "collaborator_daily_portfolio_day" ON "collaborator_daily" USING btree ("portfolio_id","day");