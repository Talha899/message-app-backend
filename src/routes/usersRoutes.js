import express from 'express';
import { users } from './authRoutes.js';

const router = express.Router();

/**
 * GET /api/users
 * Get all registered users (only users who signed up)
 */
router.get('/', async (req, res) => {
  try {
    // Get all users from auth system (only real signed-up users)
    const allUsers = Array.from(users.values()).map(user => ({
      id: user.id,
      name: user.name,
      email: user.email,
      status: 'online', // In production, track real online status
      lastSeen: Date.now(),
    }));
    
    res.json({ users: allUsers });
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

/**
 * GET /api/users/:id
 * Get user by ID (only registered users)
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const user = users.get(id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Return user without password
    const { password, ...userWithoutPassword } = user;
    res.json({
      ...userWithoutPassword,
      status: 'online',
      lastSeen: Date.now(),
    });
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

export default router;

