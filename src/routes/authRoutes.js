import express from 'express';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

// In-memory user storage (replace with database in production)
// Exported so other routes can access registered users
export const users = new Map();

// Simple JWT token generator (for demo - use proper JWT library in production)
const generateToken = (userId) => {
  const token = Buffer.from(JSON.stringify({ userId, exp: Date.now() + 86400000 })).toString('base64');
  return token;
};

/**
 * POST /api/auth/signup
 * Register a new user
 */
router.post('/signup', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json({ 
        error: 'Email, password, and name are required',
        field: !email ? 'email' : !password ? 'password' : 'name'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        error: 'Password must be at least 6 characters',
        field: 'password'
      });
    }

    // Check if user exists
    const existingUser = Array.from(users.values()).find(u => u.email === email.toLowerCase());
    if (existingUser) {
      return res.status(409).json({ 
        error: 'An account with this email already exists',
        field: 'email'
      });
    }

    // Create user
    const userId = uuidv4();
    const user = {
      id: userId,
      email: email.toLowerCase(),
      name: name.trim(),
      createdAt: Date.now(),
      // Note: In production, hash the password!
      password: password, // DO NOT STORE PLAIN TEXT IN PRODUCTION
    };

    users.set(userId, user);

    // Generate token
    const token = generateToken(userId);

    // Return user (without password) and token
    const { password: _, ...userWithoutPassword } = user;

    res.status(201).json({
      user: userWithoutPassword,
      token,
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Signup failed. Please try again.' });
  }
});

/**
 * POST /api/auth/login
 * Login existing user
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Email and password are required',
        field: !email ? 'email' : 'password'
      });
    }

    // Find user
    const user = Array.from(users.values()).find(u => u.email === email.toLowerCase());
    if (!user) {
      return res.status(401).json({ 
        error: 'Invalid email or password',
        field: 'email'
      });
    }

    // Check password (in production, use bcrypt to compare hashed passwords)
    if (user.password !== password) {
      return res.status(401).json({ 
        error: 'Invalid email or password',
        field: 'password'
      });
    }

    // Generate token
    const token = generateToken(user.id);

    // Return user (without password) and token
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      user: userWithoutPassword,
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

/**
 * GET /api/auth/me
 * Get current user (requires auth token)
 */
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const token = authHeader.substring(7);
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString());

    if (decoded.exp < Date.now()) {
      return res.status(401).json({ error: 'Token expired' });
    }

    const user = users.get(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    const { password, ...userWithoutPassword } = user;
    res.json({ user: userWithoutPassword });
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid token' });
  }
});

export default router;

