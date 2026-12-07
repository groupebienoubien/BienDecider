import "dotenv/config";
import { defineConfig } from "prisma/config";
import { getDatabaseUrl } from "./src/lib/database-url";

// `prisma generate` (postinstall) ne se connecte pas : sans URL, on met un
// espace réservé pour que npm install fonctionne. Les commandes qui se
// connectent (migrate) échoueront proprement si DATABASE_URL est absente.
function url(): string {
  try {
    return getDatabaseUrl();
  } catch {
    return "postgresql://placeholder:placeholder@localhost:5432/placeholder";
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: url() },
});
