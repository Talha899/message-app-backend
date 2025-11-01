import express from 'express';
import { getDatabase } from '../config/database.js';

const router = express.Router();

/**
 * POST /api/group-chat/messages
 * Send a message to group chat
 */
router.post('/messages', async (req, res) => {
  try {
    const { channelId, userId, userName, message } = req.body;

    if (!channelId || !userId || !userName || !message) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const messageDoc = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      channelId,
      userId,
      userName,
      text: message,
      timestamp: Date.now(),
      createdAt: new Date(),
    };

    const db = getDatabase();
    if (db) {
      await db.collection('groupMessages').insertOne(messageDoc);
    }

    res.status(201).json({
      message: messageDoc,
      success: true,
    });
  } catch (error) {
    console.error('Group message send error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

/**
 * GET /api/group-chat/messages/:channelId
 * Get all messages for a channel
 */
router.get('/messages/:channelId', async (req, res) => {
  try {
    const { channelId } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const db = getDatabase();
    
    if (db) {
      const messages = await db.collection('groupMessages')
        .find({ channelId })
        .sort({ timestamp: 1 })
        .limit(limit)
        .toArray();

      // Return raw messages with userId - frontend will determine role
      const formattedMessages = messages.map(msg => ({
        id: msg.id,
        text: msg.text,
        timestamp: msg.timestamp,
        userName: msg.userName,
        userId: msg.userId,
      }));

      return res.json({ messages: formattedMessages });
    }

    res.json({ messages: [] });
  } catch (error) {
    console.error('Group messages fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

export default router;

