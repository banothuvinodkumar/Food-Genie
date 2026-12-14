const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../config/config.env') });
const mongoose = require('mongoose');
const connectDatabase = require('../config/database');
const { seedCatalogue } = require('../services/catalogueService');
(async () => {
  try { await connectDatabase(); console.log('Catalogue ready:', await seedCatalogue()); }
  catch (error) { console.error('Unable to seed catalogue:', error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
