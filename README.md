# Chatbot Backend API

Express.js backend server for the Chatbot Assistant Challenge. Handles OpenAI integration, MongoDB persistence, and ticket generation.

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Create a `.env` file in the root directory:

```env
# OpenAI API Key (REQUIRED)
OPENAI_API_KEY=sk-your-openai-api-key-here

# MongoDB Connection URI
MONGODB_URI=mongodb://localhost:27017/chatbot
# Or for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/chatbot

# Server Port
PORT=3000

# CORS Origin (for mobile app)
CORS_ORIGIN=*

# Request Timeout (ms)
REQUEST_TIMEOUT=25000
```

### 3. Start MongoDB (if using local)

Make sure MongoDB is running locally, or use MongoDB Atlas cloud service.

### 4. Run Server

```bash
# Production
npm start

# Development (with auto-reload)
npm run dev
```

Server will start on `http://localhost:3000`

## 📡 API Endpoints

### POST `/api/chat/session`

Create a new chat session.

**Response:**
```json
{
  "sessionId": "uuid"
}
```

### POST `/api/chat/message`

Send a message and get assistant response.

**Request:**
```json
{
  "sessionId": "uuid",
  "message": "The mobile app",
  "context": {
    "product": null,
    "issue": null,
    "urgency": null,
    "ticketId": null
  }
}
```

**Response:**
```json
{
  "reply": "Got it — which issue are you running into?",
  "context": {
    "product": "Mobile App",
    "issue": null,
    "urgency": null,
    "ticketId": null,
    "state": "collecting_issue"
  },
  "latencyMs": 742
}
```

## 🏗️ Architecture

- **Express.js** - Web server framework
- **OpenAI API** - LLM integration (GPT-4o-mini for low latency)
- **MongoDB** - Session and ticket persistence
- **Conversation State Machine** - Tracks product/issue/urgency collection
- **Ticket Generator** - Creates unique ticket IDs (T-####)

## 🔒 Security

- API keys stored in environment variables (never in code)
- Input validation and length limits
- Request timeouts (20s default)
- CORS configuration

## 📊 Features

- ✅ Real-time OpenAI integration
- ✅ Conversation context tracking
- ✅ Ticket generation with unique IDs
- ✅ MongoDB persistence
- ✅ Latency measurement
- ✅ Error handling and retries
- ✅ Request cancellation support

## 🐛 Troubleshooting

**OpenAI API errors:**
- Check your API key in `.env`
- Verify API key has sufficient credits
- Check rate limits

**MongoDB connection errors:**
- Verify MongoDB is running
- Check connection URI in `.env`
- Ensure network access (for Atlas)

**Port already in use:**
- Change PORT in `.env`
- Or kill the process using port 3000

