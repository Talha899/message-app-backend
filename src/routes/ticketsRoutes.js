import express from 'express';
import { getDatabase } from '../config/database.js';

const router = express.Router();

/**
 * GET /api/tickets
 * Get all tickets
 */
router.get('/', async (req, res) => {
  try {
    const db = getDatabase();
    
    if (db) {
      // Fetch from MongoDB
      let tickets = await db.collection('tickets')
        .find({})
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();
      
      // Ensure createdAt is a timestamp (number)
      tickets = tickets.map(ticket => ({
        ...ticket,
        createdAt: ticket.createdAt instanceof Date 
          ? ticket.createdAt.getTime() 
          : ticket.createdAt,
      }));
      
      console.log(`Returning ${tickets.length} tickets`);
      return res.json({ tickets });
    }
    
    // Fallback: return empty array if no database
    console.log('No database, returning empty tickets array');
    res.json({ tickets: [] });
  } catch (error) {
    console.error('Tickets fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
});

/**
 * GET /api/tickets/:id
 * Get specific ticket
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDatabase();
    
    if (db) {
      const ticket = await db.collection('tickets').findOne({ ticketId: id });
      
      if (!ticket) {
        return res.status(404).json({ error: 'Ticket not found' });
      }
      
      return res.json(ticket);
    }
    
    res.status(404).json({ error: 'Ticket not found' });
  } catch (error) {
    console.error('Ticket fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch ticket' });
  }
});

export default router;

