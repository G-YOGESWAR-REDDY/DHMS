const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const appointments = await prisma.appointment.findMany({
    orderBy: { created_at: 'desc' },
    take: 5,
    include: {
      patient: { include: { user: true } },
      doctor: { include: { user: true } },
      lab_orders: true,
      enhanced_prescription: true
    }
  });

  console.log(JSON.stringify(appointments, null, 2));
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
