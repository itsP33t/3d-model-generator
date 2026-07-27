import { auth } from "../lib/auth";
import { prisma } from "../lib/db";

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "admin") {
      await prisma.user.update({ where: { id: existing.id }, data: { role: "admin" } });
      console.log(`Promoted ${email} to admin.`);
    } else {
      console.log(`Admin ${email} already exists — nothing to do.`);
    }
    return;
  }

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);
  const userId = crypto.randomUUID();

  await prisma.$transaction([
    prisma.user.create({
      data: {
        id: userId,
        email,
        name: "Peter",
        emailVerified: true,
        role: "admin",
      },
    }),
    prisma.account.create({
      data: {
        id: crypto.randomUUID(),
        userId,
        providerId: "credential",
        accountId: userId,
        password: hash,
      },
    }),
  ]);

  console.log(`Created admin ${email}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
