import { getDatabase } from '../config/database.js';

/**
 * Generates a unique ticket ID in format T-####
 */
export const generateTicketId = async () => {
  const db = getDatabase();
  
  if (db) {
    const ticketsCollection = db.collection('tickets');
    
    // Find the highest ticket number
    const lastTicket = await ticketsCollection
      .findOne({}, { sort: { ticketNumber: -1 } });
    
    const nextNumber = lastTicket ? lastTicket.ticketNumber + 1 : 1000;
    const ticketId = `T-${nextNumber}`;
    
    // Store ticket info
    await ticketsCollection.insertOne({
      ticketId,
      ticketNumber: nextNumber,
      createdAt: new Date(),
    });
    
    return ticketId;
  } else {
    // Fallback: generate ticket ID without persistence
    const randomNumber = Math.floor(Math.random() * 9000) + 1000;
    return `T-${randomNumber}`;
  }
};

/**
 * Creates a ticket with the given context
 */
export const createTicket = async (context) => {
  const ticketId = await generateTicketId();
  const db = getDatabase();
  
  console.log('Creating ticket with context:', context);
  
  if (db) {
    const ticket = {
      ticketId,
      product: context.product || 'Unknown Product',
      issue: context.issue || 'No issue description',
      urgency: context.urgency || 'medium',
      createdAt: Date.now(), // Use timestamp instead of Date object
      status: 'open',
    };
    
    console.log('Ticket to be stored:', ticket);
    
    await db.collection('tickets').updateOne(
      { ticketId },
      { $set: ticket },
      { upsert: true }
    );
  }
  
  return ticketId;
};

