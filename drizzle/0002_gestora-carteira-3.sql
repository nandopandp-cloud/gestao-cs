UPDATE "portfolios"
SET "manager_name" = 'Rosana Palmeira', "manager_email" = 'rosana.palmeira@jovensgenios.com'
WHERE "name" = 'Carteira 3' AND ("manager_email" IS NULL OR "manager_email" = 'rosana.palmeira@jovensgenios.com');
