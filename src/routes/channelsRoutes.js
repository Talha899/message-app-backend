import express from 'express';

const router = express.Router();

// Three main channels
const CHANNELS = [
  {
    id: 'support',
    name: '#support',
    description: 'AI assistant for creating support tickets',
    type: 'public',
    memberCount: 1,
    purpose: 'Chat with AI to create support tickets',
  },
  {
    id: 'tickets',
    name: '#tickets',
    description: 'View all submitted support tickets',
    type: 'public',
    memberCount: 1,
    purpose: 'Browse and track all support tickets',
  },
  {
    id: 'group-chat',
    name: '#group-chat',
    description: 'General group chat with all users',
    type: 'public',
    memberCount: 5,
    purpose: 'Chat with other users in the team',
  },
];

/**
 * GET /api/channels
 * Get all channels
 */
router.get('/', async (req, res) => {
  try {
    res.json({ channels: CHANNELS });
  } catch (error) {
    console.error('Channels fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch channels' });
  }
});

/**
 * GET /api/channels/:id
 * Get channel by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const channel = CHANNELS.find(c => c.id === id);
    
    if (!channel) {
      return res.status(404).json({ error: 'Channel not found' });
    }
    
    res.json(channel);
  } catch (error) {
    console.error('Channel fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch channel' });
  }
});

export default router;

