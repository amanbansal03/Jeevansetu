const mongoose = require("mongoose");

// "Get Notified" waitlist - demand heatmap input for onboarding priority
const waitlistEntrySchema = new mongoose.Schema(
  {
    pincodeOrArea: { type: String, required: true },
    language: { type: String, enum: ["en", "hi", "regional"], default: "en" },
    contactPreference: { type: String, enum: ["sms", "ivr", "email"], default: "sms" },
    contact: { type: String, required: true }, // phone or email, consented
    consented: { type: Boolean, required: true },
    location: {
      type: { type: String, enum: ["Point"] },
      coordinates: [Number],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("WaitlistEntry", waitlistEntrySchema);
