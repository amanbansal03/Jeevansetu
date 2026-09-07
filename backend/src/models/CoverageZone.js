const mongoose = require("mongoose");

// Powers the public "Coverage Promise & Expansion Radar" map
const coverageZoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true }, // e.g. "Delhi NCR", "Lucknow"
    pincode: String,
    center: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [0, 0] },
    },
    radiusKm: { type: Number, default: 10 },
    status: {
      type: String,
      enum: ["live", "limited", "onboarding", "coming_soon"],
      default: "coming_soon",
    },
  },
  { timestamps: true }
);

coverageZoneSchema.index({ center: "2dsphere" });

module.exports = mongoose.model("CoverageZone", coverageZoneSchema);
