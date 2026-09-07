const mongoose = require("mongoose");

// Private operator, hospital fleet, or NGO that owns ambulances (Operator Portal)
const operatorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, enum: ["private", "hospital", "ngo", "government"], required: true },
    contactEmail: String,
    contactPhone: String,
    verified: { type: Boolean, default: false }, // AIS-125 / Form 22-A audit passed
    verificationDocs: [String], // file URLs
    city: String,
    slaMinutes: { type: Number, default: 15 }, // dispatch SLA commitment
  },
  { timestamps: true }
);

module.exports = mongoose.model("Operator", operatorSchema);
