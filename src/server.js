// Load environment variables FIRST, before any other imports
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import { connectToDatabase, getDatabase } from './config/database.js';
import chatRoutes from './routes/chatRoutes.js';
import usersRoutes from './routes/usersRoutes.js';
import channelsRoutes from './routes/channelsRoutes.js';
import authRoutes from './routes/authRoutes.js';
import ticketsRoutes from './routes/ticketsRoutes.js';
import groupChatRoutes from './routes/groupChatRoutes.js';
import directMessagesRoutes from './routes/directMessagesRoutes.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*', // Allow all origins for development
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/channels', channelsRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/group-chat', groupChatRoutes);
app.use('/api/direct-messages', directMessagesRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start server
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectToDatabase();
    
    // Start listening on all network interfaces (0.0.0.0) to allow mobile device connections
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`📱 Also accessible at http://192.168.18.7:${PORT} (for mobile devices)`);
      console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔑 OpenAI configured: ${process.env.OPENAI_API_KEY ? 'Yes' : 'No'}`);
      const db = getDatabase();
      console.log(`💾 MongoDB: ${db ? 'Connected' : 'Not connected (running without persistence)'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  const { closeDatabase } = await import('./config/database.js');
  await closeDatabase();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  const { closeDatabase } = await import('./config/database.js');
  await closeDatabase();
  process.exit(0);
});

startServer();

