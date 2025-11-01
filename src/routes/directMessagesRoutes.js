import express from 'express';
import { getDatabase } from '../config/database.js';

const router = express.Router();

/**
 * POST /api/direct-messages/send
 * Send a direct message between two users
 */
router.post('/send', async (req, res) => {
  try {
    const { fromUserId, toUserId, fromUserName, message } = req.body;

    if (!fromUserId || !toUserId || !fromUserName || !message) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Create a conversation ID (sorted user IDs to ensure consistency)
    const conversationId = [fromUserId, toUserId].sort().join('-');

    const messageDoc = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      conversationId,
      fromUserId,
      toUserId,
      fromUserName,
      text: message,
      timestamp: Date.now(),
      createdAt: new Date(),
      read: false,
    };

    const db = getDatabase();
    if (db) {
      await db.collection('directMessages').insertOne(messageDoc);
    }

    res.status(201).json({
      message: messageDoc,
      success: true,
    });
  } catch (error) {
    console.error('Direct message send error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

/**
 * GET /api/direct-messages/conversation/:userId1/:userId2
 * Get all messages between two users
 */
router.get('/conversation/:userId1/:userId2', async (req, res) => {
  try {
    const { userId1, userId2 } = req.params;
    const limit = parseInt(req.query.limit) || 100;

    // Create conversation ID (sorted to ensure consistency)
    const conversationId = [userId1, userId2].sort().join('-');

    const db = getDatabase();
    
    if (db) {
      const messages = await db.collection('directMessages')
        .find({ conversationId })
        .sort({ timestamp: 1 })
        .limit(limit)
        .toArray();

      // Return raw messages with userId - frontend will determine role
      const formattedMessages = messages.map(msg => ({
        id: msg.id,
        text: msg.text,
        timestamp: msg.timestamp,
        userName: msg.fromUserName,
        userId: msg.fromUserId,
      }));

      return res.json({ messages: formattedMessages });
    }

    res.json({ messages: [] });
  } catch (error) {
    console.error('Direct messages fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

/**
 * GET /api/direct-messages/conversations/:userId
 * Get all conversations for a user (for conversation list)
 */
router.get('/conversations/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const db = getDatabase();
    
    if (db) {
      // Get all messages involving this user
      const messages = await db.collection('directMessages')
        .find({
          $or: [{ fromUserId: userId }, { toUserId: userId }]
        })
        .sort({ timestamp: -1 })
        .toArray();

      // Group by conversation and get last message for each
      const conversations = {};
      messages.forEach(msg => {
        const { conversationId } = msg;
        if (!conversations[conversationId]) {
          conversations[conversationId] = {
            conversationId,
            lastMessage: msg.text,
            lastMessageTime: msg.timestamp,
            unreadCount: 0,
          };
        }
      });

      return res.json({ conversations: Object.values(conversations) });
    }

    res.json({ conversations: [] });
  } catch (error) {
    console.error('Conversations fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

export default router;

