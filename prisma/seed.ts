import { PrismaClient } from "@prisma/client";
import { seedKaoyanDatabase } from "../src/lib/seed-helper";

const prisma = new PrismaClient();

async function main() {
  const res = await seedKaoyanDatabase(prisma);
  if (res.skipped) {
    console.log(`Database already initialized (${res.seededWords} words).`);
  } else {
    console.log(`Successfully seeded ${res.seededWords} Kaoyan words into PostgreSQL.`);
  }
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
