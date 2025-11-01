import { getDatabase } from '../config/database.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Creates a new chat session
 */
export const createSession = async () => {
  const sessionId = uuidv4();
  const db = getDatabase();
  
  if (db) {
    const session = {
      sessionId,
      createdAt: new Date(),
      updatedAt: new Date(),
      context: {
        product: null,
        issue: null,
        urgency: null,
        ticketId: null,
        state: 'greeting',
      },
      messages: [],
    };
    
    await db.collection('sessions').insertOne(session);
  }
  
  return { sessionId };
};

/**
 * Gets session by ID
 */
export const getSession = async (sessionId) => {
  const db = getDatabase();
  if (!db) return null;
  return await db.collection('sessions').findOne({ sessionId });
};

/**
 * Updates session context and messages
 */
export const updateSession = async (sessionId, context, message) => {
  const db = getDatabase();
  if (!db) return; // Skip persistence if MongoDB not available
  
  await db.collection('sessions').updateOne(
    { sessionId },
    {
      $set: {
        context,
        updatedAt: new Date(),
      },
      $push: {
        messages: {
          $each: [message],
          $slice: -50, // Keep last 50 messages
        },
      },
    },
    { upsert: true }
  );
};

