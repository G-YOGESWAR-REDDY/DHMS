require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixDoctors() {
  console.log("Checking for Doctors without profiles...");
  
  const doctorsWithoutProfiles = await prisma.user.findMany({
    where: {
      role: 'DOCTOR',
      doctor: null
    }
  });

  console.log(`Found ${doctorsWithoutProfiles.length} missing doctor profiles.`);

  for (const doc of doctorsWithoutProfiles) {
    await prisma.doctor.create({
      data: {
        user_id: doc.id,
        department: 'General medicine',
        qualification: 'MBBS',
        experience: 0,
        availability_schedule: 'Mon-Fri: 9AM-5PM'
      }
    });
    console.log(`Created profile for Dr. ${doc.name}`);
  }

  process.exit(0);
}

fixDoctors().catch(e => {
  console.error(e);
  process.exit(1);
});
