const mongoose = require('mongoose');
const User = require('./src/models/User.schema');

const MONGO_URI = process.env.MONGO_URI || "mongodb://mongodb:27017/syncnet";

// ===== RETRY CONNECT =====
const connectWithRetry = async () => {
  let retries = 5;

  while (retries) {
    try {
      await mongoose.connect(MONGO_URI);
      console.log("Mongo connected (seed)");
      return;
    } catch (err) {
      console.log(`Mongo connect failed, retrying... (${retries - 1} left)`);
      retries--;
      await new Promise(res => setTimeout(res, 3000));
    }
  }

  console.error("Could not connect to MongoDB after retries");
  process.exit(1);
};

// ===== SEED =====
const seedUsers = async () => {
  try {
    await connectWithRetry();

    const users = [
      {
        name: "Trinh Nghi",
        email: "trinhnghi@gmail.com",
        password: "123456"
      },
      {
        name: "Cong Thinh",
        email: "congthinh@gmail.com",
        password: "123456"
      },
      {
        name: "Duy Khang",
        email: "duykhang@gmail.com",
        password: "123456"
      }
    ];

    for (const u of users) {
      const exists = await User.findOne({ email: u.email });

      if (!exists) {
        await User.create(u);

        console.log(`Seeded: ${u.email}`);
      } else {
        console.log(`Skipped (exists): ${u.email}`);
      }
    }

    console.log("Seeding completed");
    process.exit(0);

  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  }
};

seedUsers();