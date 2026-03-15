const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function cleanDummyData() {
  console.log("Cleaning old dummy data from database...");
  const updated = await prisma.patient.updateMany({
    where: {
      address: 'Please update address'
    },
    data: {
      dob: null,
      gender: null,
      address: null,
      medical_history: null
    }
  });
  console.log(`Updated ${updated.count} patient records.`);
  process.exit(0);
}

cleanDummyData().catch(e => {
  console.error(e);
  process.exit(1);
});
