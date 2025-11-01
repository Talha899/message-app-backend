import OpenAI from 'openai';

let openai = null;

// Lazy initialization - only create client when first used
const getOpenAIClient = () => {
  if (!openai) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is missing. Please set it in your .env file.');
    }
    openai = new OpenAI({
      apiKey: apiKey,
    });
  }
  return openai;
};

const MAX_PROMPT_LENGTH = 2000;
const TIMEOUT_MS = 20000;

/**
 * Builds the system prompt for the support assistant
 */
const buildSystemPrompt = (context) => {
  const state = context.state || 'greeting';
  
  let systemPrompt = `You are a helpful support assistant. Your goal is to help users create support tickets by collecting:
1. Product name
2. Issue description
3. Urgency level (low, medium, or high)

Current conversation state: ${state}`;

  if (context.product) {
    systemPrompt += `\nProduct: ${context.product}`;
  }
  if (context.issue) {
    systemPrompt += `\nIssue: ${context.issue}`;
  }
  if (context.urgency) {
    systemPrompt += `\nUrgency: ${context.urgency}`;
  }

  systemPrompt += `\n\nInstructions:
- Be friendly and conversational
- Ask one question at a time
- When all information is collected (product, issue, urgency), ask: "I'm creating a ticket for [product]: [issue] ([urgency]). Submit now?"
- Only proceed to ticket creation when the user confirms with "yes" or similar
- Keep responses concise (2-3 sentences max)
- If information is unclear, ask for clarification`;

  return systemPrompt;
};

/**
 * Extracts structured data from conversation history (looking at USER messages)
 */
const extractContext = (reply, currentContext, conversationHistory) => {
  const newContext = { ...currentContext };
  
  console.log('===== EXTRACT CONTEXT DEBUG =====');
  console.log('Current context:', currentContext);
  console.log('Conversation history:', JSON.stringify(conversationHistory, null, 2));
  
  // Get recent user messages
  const userMessages = conversationHistory
    .filter(msg => msg.role === 'user')
    .map(msg => msg.content);
  
  console.log('User messages:', userMessages);
  
  const lastUserMessage = userMessages[userMessages.length - 1] || '';
  
  console.log('Last user message:', lastUserMessage);
  console.log('Current state:', currentContext.state);
  
  // Extract product from FIRST user message (when in greeting state)
  if (!newContext.product && currentContext.state === 'greeting') {
    // The first meaningful user response is likely the product
    if (lastUserMessage && lastUserMessage.length > 0) {
      console.log('→ Extracting PRODUCT:', lastUserMessage.trim());
      newContext.product = lastUserMessage.trim();
      newContext.state = 'collecting_issue';
    }
  }

  // Extract issue from SECOND user message (when in collecting_issue state)
  if (!newContext.issue && newContext.product && currentContext.state === 'collecting_issue') {
    if (lastUserMessage && lastUserMessage.length > 0) {
      console.log('→ Extracting ISSUE:', lastUserMessage.trim());
      newContext.issue = lastUserMessage.trim();
      newContext.state = 'collecting_urgency';
    }
  }

  // Extract urgency from THIRD user message or keywords (when in collecting_urgency state)
  if (!newContext.urgency && newContext.product && newContext.issue && currentContext.state === 'collecting_urgency') {
    const lowerMsg = lastUserMessage.toLowerCase();
    if (lowerMsg.includes('high') || lowerMsg.includes('urgent') || lowerMsg === 'high') {
      console.log('→ Extracting URGENCY: high');
      newContext.urgency = 'high';
    } else if (lowerMsg.includes('medium') || lowerMsg.includes('moderate') || lowerMsg === 'medium') {
      console.log('→ Extracting URGENCY: medium');
      newContext.urgency = 'medium';
    } else if (lowerMsg.includes('low') || lowerMsg === 'low') {
      console.log('→ Extracting URGENCY: low');
      newContext.urgency = 'low';
    } else {
      // Default to medium if not specified
      console.log('→ Extracting URGENCY (default): medium');
      newContext.urgency = 'medium';
    }
  }

  // Check if confirming ticket (from assistant's reply)
  const lowerReply = reply.toLowerCase();
  if (lowerReply.includes('submit now') || lowerReply.includes('creating a ticket')) {
    newContext.state = 'confirming';
  }

  console.log('New context after extraction:', newContext);
  console.log('===== END EXTRACT CONTEXT =====');

  return newContext;
};

/**
 * Determines the next conversation state
 */
const determineState = (context, reply, userMessage) => {
  const lowerReply = reply.toLowerCase();
  const lowerUserMsg = userMessage.toLowerCase();

  // If user confirms submission
  if (context.state === 'confirming' && 
      (lowerUserMsg.includes('yes') || lowerUserMsg.includes('confirm') || lowerUserMsg === 'y')) {
    return 'complete';
  }

  // If all info collected and not yet confirming
  if (context.product && context.issue && context.urgency && context.state !== 'confirming') {
    return 'confirming';
  }

  // Determine what to collect next
  if (!context.product) {
    return 'collecting_product';
  }
  if (!context.issue) {
    return 'collecting_issue';
  }
  if (!context.urgency) {
    return 'collecting_urgency';
  }

  return context.state || 'greeting';
};

/**
 * Calls OpenAI API with timeout and error handling
 */
export const callOpenAI = async (messages, context) => {
  const startTime = Date.now();

  try {
    const systemPrompt = buildSystemPrompt(context);
    
    const chatMessages = [
      { role: 'system', content: systemPrompt },
      ...messages,
    ];

    // Truncate if too long
    const totalLength = chatMessages.reduce((sum, msg) => sum + msg.content.length, 0);
    if (totalLength > MAX_PROMPT_LENGTH) {
      // Keep system message and most recent messages
      const truncated = [chatMessages[0], ...chatMessages.slice(-5)];
      chatMessages.length = 0;
      chatMessages.push(...truncated);
    }

    const client = getOpenAIClient();
    const completion = await Promise.race([
      client.chat.completions.create({
        model: 'gpt-4o-mini', // Using faster/cheaper model for low latency
        messages: chatMessages,
        temperature: 0.7,
        max_tokens: 150,
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('LLM timeout')), TIMEOUT_MS)
      ),
    ]);

    const reply = completion.choices[0]?.message?.content || 'I apologize, I encountered an error. Could you please repeat that?';
    const latencyMs = Date.now() - startTime;

    return { reply, latencyMs };
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    
    if (error.message === 'LLM timeout') {
      throw new Error('Upstream LLM timeout');
    }
    
    if (error.response?.status === 401) {
      throw new Error('Invalid API key');
    }
    
    if (error.response?.status === 429) {
      throw new Error('Rate limit exceeded');
    }
    
    console.error('OpenAI API error:', error);
    throw new Error('Failed to get response from assistant');
  }
};

/**
 * Processes a user message and returns assistant response with updated context
 */
export const processMessage = async (userMessage, currentContext, conversationHistory) => {
  // Normalize input
  const trimmedMessage = userMessage.trim();
  if (!trimmedMessage || trimmedMessage.length === 0) {
    throw new Error('Message cannot be empty');
  }
  if (trimmedMessage.length > 500) {
    throw new Error('Message too long (max 500 characters)');
  }

  // Build conversation history for context
  const messages = conversationHistory.map(msg => ({
    role: msg.role,
    content: msg.content,
  }));
  messages.push({ role: 'user', content: trimmedMessage });

  console.log('Current context before AI call:', currentContext);
  console.log('User message:', trimmedMessage);

  // Call OpenAI
  const { reply, latencyMs } = await callOpenAI(messages, currentContext);

  console.log('AI reply:', reply);

  // Extract and update context from conversation (including this message)
  let updatedContext = extractContext(reply, currentContext, messages);
  
  // Determine state based on what we have
  updatedContext.state = determineState(updatedContext, reply, trimmedMessage);

  console.log('Updated context after extraction:', updatedContext);

  return {
    reply,
    context: updatedContext,
    latencyMs,
  };
};

