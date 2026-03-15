const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
require('dotenv').config();

async function test() {
  console.log('Testing Paradox DB connection...');
  console.log('DATABASE_URL:', process.env.DATABASE_URL);
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  try {
    const adapter = new PrismaPg(pool);
    const prisma = new PrismaClient({ adapter });
    
    await prisma.$connect();
    console.log('✅ Connection Successful!');
    
    const count = await prisma.user.count();
    console.log('User count:', count);
    
    await prisma.$disconnect();
  } catch (err) {
    console.error('❌ Connection Failed:', err);
  } finally {
    await pool.end();
  }
}

test();
