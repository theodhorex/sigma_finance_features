// Factory PrismaClient (Prisma 7 + driver adapter MariaDB/MySQL). Tanpa "server-only"
// supaya bisa dipakai skrip CLI (seed, import) maupun lib/prisma.ts.
import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });
}
