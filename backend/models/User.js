const mongoose = require("mongoose");

// ---- Counter schema for userId auto-increment ----
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});
const Counter = mongoose.model("Counter", counterSchema);

// ---- User schema ----
const userSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, "User ID is required"],
      unique: true,
      trim: true,
      match: [/^U-\d{5}$/, "User ID must follow the format U-00001"]
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email format"]
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      match: [
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/,
        "Password must be 8+ chars and include upper, lower, number, and symbol"
      ],
      select: false // Do not return password by default
    },
    fullname: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: [2, "Full name must be at least 2 characters"],
      maxlength: [100, "Full name cannot exceed 100 characters"],
      match: [
        /^[A-Za-z\s'-]+$/,
        "Full name can only contain letters, spaces, hyphens, and apostrophes"
      ]
    },
    role: {
      type: String,
      required: [true, "Role is required"],
      enum: ["admin", "chef", "manager"],
      default: "manager"
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      match: [
        /^\+61\s?4\d{2}\s?\d{3}\s?\d{3}$/,
        "Invalid Australian mobile format. Use +61 4xx xxx xxx"
      ]
    },
    isLoggedIn: { type: Boolean, default: false } // Track login state per user
  },
  {
    timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" },
    toJSON: {
      // Strip password and __v from JSON responses
      transform(doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      }
    }
  }
);

// Auto-generate userId before validation
userSchema.pre("validate", async function (next) {
  try {
    if (this.isNew && !this.userId) {
      const c = await Counter.findByIdAndUpdate(
        "userId",
        { $inc: { seq: 1 } },
        { upsert: true, new: true }
      );
      this.userId = `U-${String(c.seq).padStart(5, "0")}`;
    }
    next();
  } catch (err) {
    next(err);
  }
});

const User = mongoose.model("User", userSchema);
module.exports = User;
