const mongoose = require("mongoose");

const mongooseOptions = {
  maxPoolSize: 5, 
  serverSelectionTimeoutMS: 5000, 
  socketTimeoutMS: 45000, 
};

const connectWithRetry = async () => {  
  try {
    let DB;

    DB = process.env.DATABASE;
      
    await mongoose.connect( DB ); 
    console.log(`🍃...${process.env.ENVIRONMENT} ${process.env.PROJECT_NAME} DATABASE CONNECTED SUCCESSFULLY...🍃`);
  } catch (error) {
    console.error("❌ Database connection error:", error.message);
    setTimeout(connectWithRetry, 5000); 
  }
};

connectWithRetry();
