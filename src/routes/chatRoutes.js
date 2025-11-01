import express from 'express';
import { processMessage } from '../services/openaiService.js';
import { createTicket } from '../services/ticketService.js';
import { getSession, updateSession } from '../services/sessionService.js';
import { ConversationState } from '../utils/types.js';

const router = express.Router();

/**
 * POST /api/chat/session
 * Initialize a new chat session
 */
router.post('/session', async (req, res) => {
  try {
    const { createSession } = await import('../services/sessionService.js');
    const result = await createSession();
    res.json(result);
  } catch (error) {
    console.error('Session creation error:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

/**
 * POST /api/chat/message
 * Send a message and get assistant response
 */
router.post('/message', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const { sessionId, message, context } = req.body;

    // Validation
    if (!sessionId || !message) {
      return res.status(400).json({ error: 'sessionId and message are required' });
    }

    // Get or use provided context
    let currentContext = context || {
      product: null,
      issue: null,
      urgency: null,
      ticketId: null,
      state: 'greeting',
    };

    // Try to load session from DB to get conversation history
    let session = null;
    try {
      session = await getSession(sessionId);
    } catch (error) {
      console.warn('Session not found, using provided context');
    }

    // Build conversation history
    const conversationHistory = session?.messages || [];

    // Check if user is confirming ticket submission
    const userMessageLower = message.toLowerCase().trim();
    if (currentContext.state === 'confirming' && 
        (userMessageLower === 'yes' || userMessageLower === 'y' || userMessageLower.includes('confirm'))) {
      
      // Generate ticket
      const ticketId = await createTicket(currentContext);
      currentContext.ticketId = ticketId;
      currentContext.state = ConversationState.COMPLETE;
      
      const reply = `Ticket #${ticketId} submitted. We'll follow up shortly.`;
      const latencyMs = Date.now() - startTime;

      // Update session
      await updateSession(sessionId, currentContext, {
        role: 'user',
        content: message,
        timestamp: Date.now(),
      });
      await updateSession(sessionId, currentContext, {
        role: 'assistant',
        content: reply,
        timestamp: Date.now(),
      });

      return res.json({
        reply,
        context: currentContext,
        latencyMs,
      });
    }

    // Process message with OpenAI
    const result = await processMessage(message, currentContext, conversationHistory);
    
    // If all info collected and not yet confirming, suggest confirmation
    if (result.context.product && 
        result.context.issue && 
        result.context.urgency && 
        result.context.state !== 'confirming' &&
        !result.reply.toLowerCase().includes('submit now')) {
      
      result.context.state = 'confirming';
      result.reply = `I'm creating a ticket for ${result.context.product}: ${result.context.issue} (${result.context.urgency} priority). Submit now?`;
    }

    // Update session in database
    await updateSession(sessionId, result.context, {
      role: 'user',
      content: message,
      timestamp: Date.now(),
    });
    await updateSession(sessionId, result.context, {
      role: 'assistant',
      content: result.reply,
      timestamp: Date.now(),
    });

    res.json(result);
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    console.error('Message processing error:', error);

    // Handle specific error types
    if (error.message.includes('timeout')) {
      return res.status(504).json({
        error: 'Upstream LLM timeout',
        retryAfterMs: 1000,
      });
    }

    if (error.message.includes('API key')) {
      return res.status(500).json({
        error: 'Configuration error',
        retryAfterMs: 0,
      });
    }

    res.status(500).json({
      error: error.message || 'Failed to process message',
      retryAfterMs: 1000,
    });
  }
});

export default router;

