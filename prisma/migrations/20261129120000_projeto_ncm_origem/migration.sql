-- NCM e país de origem do produto do projeto
ALTER TABLE "funding_projects" ADD COLUMN "ncm" TEXT;
ALTER TABLE "funding_projects" ADD COLUMN "originCountry" TEXT;

-- Projetos antigos guardavam o NCM no lugar da categoria: copia para o campo próprio
UPDATE "funding_projects" SET "ncm" = "productCategory"
WHERE "productCategory" GLOB '[0-9][0-9][0-9][0-9].[0-9][0-9].[0-9][0-9]';
