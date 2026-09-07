const mongoose = require("mongoose");

// One SOS -> trip lifecycle:
// caller layer -> coverage -> dispatch -> tracking -> hospital handoff
const tripSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    channel: {
      type: String,
      enum: ["app", "ivr", "sms", "caregiver"],
      default: "app",
    },

    pickupLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },

      coordinates: {
        type: [Number],
        required: true,
      },
    },

    address: String,

    // Triage engine output
    triage: {
      urgencyTier: {
        type: String,
        enum: ["low", "medium", "high", "critical"],
      },

      suggestedEquipment: [String],

      suggestedAmbulanceTier: {
        type: String,
        enum: ["BLS", "ALS"],
      },

      notes: String,
    },

    status: {
      type: String,

      enum: [
        "requested",
        "waitlisted",
        "matched",
        "dispatched",
        "en_route",
        "arrived_pickup",
        "en_route_hospital",
        "handed_off",
        "cancelled",
      ],

      default: "requested",
    },

    coverageState: {
      type: String,

      enum: [
        "live",
        "limited",
        "onboarding",
        "coming_soon",
      ],

      default: "live",
    },

    ambulance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ambulance",
    },

    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
    },

    etaMinutes: Number,

    dispatchedAt: Date,
    
// Automatic dispatch fallback.
// If the dispatcher does not assign an ambulance before
// this time, the auto-dispatch service can take over.
autoDispatchAt: Date,

arrivedPickupAt: Date,

  

    handedOffAt: Date,

    // Replayable audit trail
    events: [
      {
        type: {
          type: String,
        },

        payload: mongoose.Schema.Types.Mixed,

        at: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    /*
     * ==========================
     * PATIENT ↔ DRIVER MESSAGES
     * ==========================
     */

    messages: [
      {
        sender: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },

        senderRole: {
          type: String,
          enum: ["patient", "caregiver", "driver"],
          required: true,
        },

        text: {
          type: String,
          required: true,
          maxlength: 500,
          trim: true,
        },

        at: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // Fallback cascade tracking
    fallbackChannelUsed: {
      type: String,

      enum: [
        "app",
        "ivr",
        "sms",
        "caregiver_proxy",
        "official_helpline",
      ],
    },
  },

  {
    timestamps: true,
  }
);

tripSchema.index({
  pickupLocation: "2dsphere",
});

// Helps the auto-dispatch worker quickly find
// requested trips whose fallback time has arrived.
tripSchema.index({
  status: 1,
  autoDispatchAt: 1,
});

module.exports = mongoose.model("Trip", tripSchema);