import { MongoClient } from 'mongodb';

let client = null;
let db = null;

export const connectToDatabase = async () => {
  if (db) {
    return db;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/chatbot';
  
  try {
    client = new MongoClient(uri);
    await client.connect();
    db = client.db();
    console.log('✅ Connected to MongoDB');
    return db;
  } catch (error) {
    console.warn('⚠️  MongoDB connection failed (continuing without persistence):', error.message);
    console.warn('   Sessions and tickets will not be persisted. Install MongoDB or use MongoDB Atlas.');
    // Don't throw - allow server to run without MongoDB
    return null;
  }
};

export const getDatabase = () => {
  return db; // Can be null if MongoDB not connected
};

export const closeDatabase = async () => {
  if (client) {
    await client.close();
    console.log('MongoDB connection closed');
  }
};

