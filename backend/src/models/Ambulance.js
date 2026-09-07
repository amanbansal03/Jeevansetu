const mongoose = require("mongoose");

// Live fleet entity - the core "visible ambulance" from the pitch
const ambulanceSchema = new mongoose.Schema(
  {
    vehicleNumber: { type: String, required: true, unique: true },
    operator: { type: mongoose.Schema.Types.ObjectId, ref: "Operator", required: true },
    tier: { type: String, enum: ["BLS", "ALS"], default: "BLS" }, // Basic / Advanced life support
    equipment: [String], // e.g. ["oxygen", "defibrillator", "ventilator"]
    crew: [{ name: String, role: String, certified: { type: Boolean, default: false } }],

    driver: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    status: {
      type: String,
      enum: ["idle", "en_route", "dispatched", "stale", "offline"],
      default: "offline",
    },

    // Live location - GPS ping every ~30s from the driver app / VLTD ingest
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
    },
    heading: Number, // degrees, for direction arrow on the map
    lastPingAt: Date,

    complianceVerified: { type: Boolean, default: false }, // Form 22-A / AIS-125
  },
  { timestamps: true }
);

ambulanceSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Ambulance", ambulanceSchema);
