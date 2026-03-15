const express = require('express');
const app = express();
app.use(express.json());

const patientRoutes = require('./routes/patientRoutes');
app.use('/api/patients', patientRoutes);

// List all routes
app._router.stack.forEach(r => {
  if (r.handle && r.handle.stack) {
    r.handle.stack.forEach(s => {
      if (s.route) console.log(Object.keys(s.route.methods).join(',').toUpperCase(), '/api/patients' + s.route.path);
    });
  }
});
console.log('Routes loaded OK!');
process.exit(0);
