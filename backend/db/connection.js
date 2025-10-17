const mongoose = require("mongoose");

const mongoURI = "mongodb://127.0.0.1:27017/website_3";

async function connectToMongoDB() {
  try {
    await mongoose.connect(mongoURI);
    console.log("Mongo connected:", mongoURI);
  } catch (err) {
    console.error("Mongo connection error:", err);
    throw err;
  }
}

mongoose.connection.on("connected", () => console.log("Mongoose connected"));
mongoose.connection.on("error", (e) => console.error("Mongoose error:", e));
mongoose.connection.on("disconnected", () =>
  console.log("Mongoose disconnected")
);

process.on("SIGINT", async () => {
  await mongoose.connection.close();
  console.log("Mongoose closed (SIGINT)");
  process.exit(0);
});

module.exports = { connectToMongoDB };
