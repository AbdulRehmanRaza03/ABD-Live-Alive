import mongoose from "mongoose";

/**
 * Establishes connection to MongoDB Atlas using Mongoose.
 * Exits the process if the connection fails, since the API
 * cannot function safely without a database connection.
 */
const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      throw new Error("MONGODB_URI is not defined in environment variables");
    }

    const conn = await mongoose.connect(mongoUri);

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    // Stop the server from running if DB connection fails
    process.exit(1);
  }
};

export default connectDB;
