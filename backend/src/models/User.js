const mongoose = require("mongoose");

/**
 * A user can be a patient/caregiver, an ambulance driver, a hospital staffer,
 * a fleet dispatcher/operator, or an admin. Google OAuth is the primary login;
 * a password field is kept optional for local/dev accounts only.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    avatar: { type: String },
    googleId: { type: String, unique: true, sparse: true },
    passwordHash: { type: String, select: false }, // only for non-Google/dev accounts

    role: {
      type: String,
      enum: ["patient", "caregiver", "driver", "hospital", "dispatcher", "operator", "admin"],
      default: "patient",
    },

    phone: { type: String, trim: true },
    preferredLanguage: { type: String, enum: ["en", "hi", "regional"], default: "en" },

    // For drivers: which fleet/operator they belong to
    operator: { type: mongoose.Schema.Types.ObjectId, ref: "Operator" },
    // For hospital staff: which hospital they belong to
    hospital: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },

    // Caregiver mode: a patient can nominate a caregiver who can trigger SOS for them
    caregiverFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    medicalProfile: {
      bloodGroup: String,
      allergies: [String],
      conditions: [String],
      emergencyContact: { name: String, phone: String },
    },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
