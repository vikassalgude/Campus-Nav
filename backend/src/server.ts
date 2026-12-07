import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;
const app = createApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`========================================================================`);
  console.log(`🚀 CampusNav Backend API listening on http://0.0.0.0:${PORT}`);
  console.log(`📡 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`🗺️ Demo Floor:  http://localhost:${PORT}/api/floors/demo-floor-ground-001`);
  console.log(`🌐 Floor Graph: http://localhost:${PORT}/api/floors/demo-floor-ground-001/graph`);
  console.log(`========================================================================`);
});
