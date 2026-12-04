import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

import dashboardRoutes from './routes/dashboard.js';
import transactionRoutes from './routes/transactions.js';
import recurringRoutes from './routes/recurring.js';
import aiRoutes from './routes/ai.js';
import userRoutes from './routes/user.js';
import { budgetsRouter, splitsRouter, goalsRouter, logsRouter } from './routes/features.js';
import { checkDbHealth, isMongoConfigured, isPostgresConfigured, isSupabaseConfigured } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));

// Normalize multiple slashes in URL path (e.g. //api/dashboard -> /api/dashboard)
app.use((req, res, next) => {
  if (req.url) {
    req.url = req.url.replace(/\/{2,}/g, '/');
  }
  next();
});

// Request logger
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// Health check (also verifies database connectivity & keeps free-tier DBs awake)
app.get('/api/health', async (req, res) => {
  const dbHealth = await checkDbHealth();
  res.json({
    status: 'healthy',
    app: 'WealthPulse API',
    version: '1.1.0',
    storageMode: dbHealth.mode,
    databaseConnected: dbHealth.connected,
    dbError: dbHealth.error,
    geminiEnabled: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim())
  });
});

// Mount Routes
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/user', userRoutes);
app.use('/api/budgets', budgetsRouter);
app.use('/api/splits', splitsRouter);
app.use('/api/goals', goalsRouter);
app.use('/api/logs', logsRouter);

// API 404 handler
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, error: 'Endpoint not found' });
});

// Serve built frontend when available (single-server local / unified deploy mode)
const frontendDistPath = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
} else {
  app.use('*', (req, res) => {
    res.status(404).json({ success: false, error: 'Endpoint not found' });
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal Server Error'
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    const modeLabel = isMongoConfigured
      ? 'MongoDB Atlas (Permanent Cloud)'
      : isPostgresConfigured
        ? 'PostgreSQL (Neon / Cloud)'
        : isSupabaseConfigured
          ? 'Supabase PostgreSQL'
          : 'Local Storage Fallback';
    console.log(`🚀 WealthPulse Backend listening on http://localhost:${PORT}`);
    console.log(`📊 Storage Mode: ${modeLabel}`);
    console.log(`🤖 Gemini AI: ${process.env.GEMINI_API_KEY ? 'gemini-2.5-flash configured' : 'Using smart heuristic fallback until key added'}`);
  });
}

export default app;
