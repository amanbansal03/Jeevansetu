const Trip = require("../models/Trip");
const Ambulance = require("../models/Ambulance");
const User = require("../models/User");

/*
 * ==========================
 * DISPATCHER FLEET
 * ==========================
 */

async function fleet(req, res) {
  try {
    /*
     * ==========================
     * ACTIVE TRIP STATUSES
     * ==========================
     *
     * These statuses mean the ambulance
     * is genuinely working on a trip.
     */

    const activeTripStatuses = [
      "requested",
      "waitlisted",
      "matched",
      "dispatched",
      "en_route",
      "arrived_pickup",
      "en_route_hospital",
    ];

    /*
     * ==========================
     * LOAD FLEET
     * ==========================
     */

    const fleetRows = await Ambulance.find({
      status: { $ne: "offline" },
    });

    /*
     * ==========================
     * CLEAN STALE ASSIGNMENTS
     * ==========================
     *
     * If an ambulance says "busy" but
     * there is no active trip using it,
     * release it.
     */

    for (const ambulance of fleetRows) {
      if (ambulance.status === "idle") {
        continue;
      }

      const activeTrip = await Trip.findOne({
        ambulance: ambulance._id,
        status: {
          $in: activeTripStatuses,
        },
      }).select("_id status");

      if (!activeTrip) {
        console.log(
          "[FLEET CLEANUP] Releasing stale ambulance:",
          ambulance.vehicleNumber,
          "old status:",
          ambulance.status
        );

        ambulance.status = "idle";
        ambulance.driver = null;

        await ambulance.save();
      }
    }

    /*
     * ==========================
     * RETURN FRESH FLEET
     * ==========================
     */

    const ambulances = await Ambulance.find({
      status: { $ne: "offline" },
    })
      .populate(
        "operator",
        "name type"
      )
      .populate(
        "driver",
        "name email phone"
      );

    return res.json({
      ambulances,
    });
  } catch (err) {
    console.error(
      "[dispatch] fleet error:",
      err
    );

    return res.status(500).json({
      message: "Could not load fleet",
    });
  }
}
/*
 * ==========================
 * AVAILABLE DRIVERS
 * ==========================
 */

async function drivers(req, res) {
  try {
    const users = await User.find({
      role: "driver",
      isActive: true,
    }).select("name email phone");

    return res.json({
      drivers: users,
    });
  } catch (err) {
    console.error("[dispatch] drivers error:", err);

    return res.status(500).json({
      message: "Could not load drivers",
    });
  }
}

/*
 * ==========================
 * ACTIVE TRIPS
 * ==========================
 *
 * Dispatcher needs:
 * patient
 * ambulance
 * ambulance.driver
 */

async function activeTrips(req, res) {
  try {
    const trips = await Trip.find({
      status: {
        $nin: ["handed_off", "cancelled"],
      },
    })
      .populate("patient", "name phone")
      .populate({
        path: "ambulance",
        populate: {
          path: "driver",
          select: "name email phone",
        },
      })
      .sort({ createdAt: -1 });

    return res.json({ trips });
  } catch (err) {
    console.error(
      "[dispatch] active trips error:",
      err
    );

    return res.status(500).json({
      message: "Could not load active trips",
    });
  }
}

/*
 * ==========================
 * DRIVER ACTIVE TRIP
 * ==========================
 */

async function driverActiveTrip(req, res) {
  try {
    const driverAmbulances = await Ambulance.find({
      driver: req.user.sub,
    }).populate("operator", "name type verified");

    if (!driverAmbulances.length) {
      return res.json({
        trip: null,
        ambulance: null,
      });
    }

    const ambulanceIds = driverAmbulances.map(
      (ambulance) => ambulance._id
    );

    /*
     * IMPORTANT:
     * Do not rely only on ambulance.status.
     *
     * A trip can already be assigned even if the ambulance
     * status became stale/inconsistent.
     */

    const trip = await Trip.findOne({
      ambulance: {
        $in: ambulanceIds,
      },

      status: {
        $in: [
          "requested",
          "waitlisted",
          "matched",
          "dispatched",
          "en_route",
          "arrived_pickup",
          "en_route_hospital",
        ],
      },
    })
      .populate("patient", "name phone email")
      .populate("hospital", "name address phone")
      .populate({
        path: "ambulance",
        populate: {
          path: "driver",
          select: "name email phone",
        },
      })
      .sort({
        updatedAt: -1,
      });

    if (!trip) {
      return res.json({
        trip: null,
        ambulance: driverAmbulances[0],
      });
    }

    return res.json({
      trip,
      ambulance:
        trip.ambulance ||
        driverAmbulances[0],
    });
  } catch (err) {
    console.error(
      "[dispatch] driver active trip error:",
      err
    );

    return res.status(500).json({
      message: "Could not load driver trip",
    });
  }
}

/*
 * ==========================
 * ASSIGN AMBULANCE
 * ==========================
 */
async function assignAmbulance(req, res) {
  try {
    const {
      ambulanceId,
      driverId,
    } = req.body;

    /*
     * ==========================
     * BASIC VALIDATION
     * ==========================
     */

    if (!ambulanceId) {
      return res.status(400).json({
        message: "Ambulance ID is required",
      });
    }

    if (!driverId) {
      return res.status(400).json({
        message: "Driver ID is required",
      });
    }

    /*
     * ==========================
     * FIND TRIP
     * ==========================
     */

    const trip = await Trip.findById(
      req.params.id
    );

    if (!trip) {
      return res.status(404).json({
        message: "Trip not found",
      });
    }

    /*
     * ==========================
     * TRIP STATUS CHECK
     * ==========================
     */

    if (
      ["handed_off", "cancelled"].includes(
        trip.status
      )
    ) {
      return res.status(409).json({
        message:
          "This trip is no longer active",
      });
    }

    /*
     * ==========================
     * FIND AMBULANCE
     * ==========================
     */

    const ambulance =
      await Ambulance.findById(
        ambulanceId
      );

    if (!ambulance) {
      return res.status(404).json({
        message: "Ambulance not found",
      });
    }

    /*
     * ==========================
     * FIND DRIVER
     * ==========================
     */

    const driver =
      await User.findOne({
        _id: driverId,
        role: "driver",
        isActive: true,
      });

    if (!driver) {
      return res.status(400).json({
        message:
          "Selected user is not an active driver",
      });
    }

    /*
     * ==================================================
     * ALREADY ASSIGNED RECOVERY
     * ==================================================
     *
     * THIS FIXES YOUR 409 PROBLEM.
     *
     * If the trip already contains the SAME ambulance,
     * we do NOT return 409.
     *
     * We restore the assignment and resend the socket
     * events so the driver and patient receive the trip.
     */

    if (trip.ambulance) {

      /*
       * Different ambulance is already assigned.
       * That is a genuine conflict.
       */

      if (
        String(trip.ambulance) !==
        String(ambulance._id)
      ) {
        return res.status(409).json({
          message:
            "An ambulance is already assigned to this trip",
        });
      }

      /*
       * SAME ambulance.
       *
       * Repair/normalize the driver assignment.
       */

      if (
        ambulance.driver &&
        String(ambulance.driver) !==
          String(driver._id)
      ) {

        /*
         * Check whether the previous driver
         * actually has another active trip.
         */

        const oldDriverAmbulances =
          await Ambulance.find({
            driver: ambulance.driver,
          }).select("_id");

        const oldDriverAmbulanceIds =
          oldDriverAmbulances.map(
            (item) => item._id
          );

        let oldDriverActiveTrip = null;

        if (
          oldDriverAmbulanceIds.length
        ) {
          oldDriverActiveTrip =
            await Trip.findOne({
              _id: {
                $ne: trip._id,
              },

              ambulance: {
                $in:
                  oldDriverAmbulanceIds,
              },

              status: {
                $in: [
                  "requested",
                  "waitlisted",
                  "matched",
                  "dispatched",
                  "en_route",
                  "arrived_pickup",
                  "en_route_hospital",
                ],
              },
            });
        }

        if (oldDriverActiveTrip) {
          return res.status(409).json({
            message:
              "Ambulance is already being used by another active trip",
          });
        }
      }

      /*
       * Restore assignment.
       */

      ambulance.driver =
        driver._id;

      ambulance.status =
        "dispatched";

      trip.status =
        "dispatched";

      if (!trip.dispatchedAt) {
        trip.dispatchedAt =
          new Date();
      }

      /*
       * Manual assignment means the
       * automatic-dispatch timer is finished.
       */

      trip.autoDispatchAt =
        null;

      await ambulance.save();
      await trip.save();

      /*
       * ==========================
       * POPULATE AMBULANCE
       * ==========================
       */

      await ambulance.populate([
        {
          path: "operator",
          select:
            "name type verified",
        },

        {
          path: "driver",
          select:
            "name email phone",
        },
      ]);

      /*
       * ==========================
       * POPULATE TRIP
       * ==========================
       */

      await trip.populate([
        {
          path: "patient",
          select:
            "name phone email",
        },

        {
          path: "hospital",
          select:
            "name address phone",
        },

        {
          path: "ambulance",

          populate: {
            path: "driver",
            select:
              "name email phone",
          },
        },
      ]);

      /*
       * ==========================
       * SOCKET
       * ==========================
       */

      const io =
        req.app.get("io");

      /*
       * Dispatcher
       */

      io?.to("dispatcher").emit(
        "trip:assigned",
        {
          tripId: trip._id,
          ambulanceId:
            ambulance._id,
          trip,
          ambulance,
        }
      );

      /*
       * Patient
       */

      io?.to(
        `trip:${trip._id}`
      ).emit(
        "trip:status",
        {
          tripId: trip._id,
          status: "dispatched",
          trip,
          ambulance,
        }
      );

      /*
       * Compatibility event.
       */

      io?.to(
        `trip:${trip._id}`
      ).emit(
        "trip:matched",
        {
          tripId: trip._id,
          status: "dispatched",
          trip,
          ambulance,
        }
      );

      /*
       * Driver
       *
       * This is what makes the driver's
       * dashboard receive the assignment.
       */

      io?.to(
        `driver:${driver._id}`
      ).emit(
        "trip:assigned",
        {
          tripId: trip._id,
          ambulance,
          trip,
        }
      );

      return res.json({
        message:
          "Existing ambulance assignment restored successfully",

        trip,

        ambulance,
      });
    }

    /*
     * ==================================================
     * AMBULANCE AVAILABILITY
     * ==================================================
     */

    if (
      ambulance.status !== "idle"
    ) {

      /*
       * Don't blindly reject because of a stale
       * ambulance status.
       *
       * First check whether there is an actual
       * active trip using this ambulance.
       */

      const ambulanceActiveTrip =
        await Trip.findOne({
          ambulance:
            ambulance._id,

          status: {
            $in: [
              "requested",
              "waitlisted",
              "matched",
              "dispatched",
              "en_route",
              "arrived_pickup",
              "en_route_hospital",
            ],
          },
        });

      if (ambulanceActiveTrip) {
        return res.status(409).json({
          message:
            "Ambulance is not available",
        });
      }

      /*
       * No active trip means the status
       * is stale. Reset it.
       */

      ambulance.driver =
        null;

      ambulance.status =
        "idle";
    }

    /*
     * ==================================================
     * DRIVER ACTIVE ASSIGNMENT CHECK
     * ==================================================
     */

    const driverAmbulances =
      await Ambulance.find({
        driver: driver._id,
      }).select("_id");

    const driverAmbulanceIds =
      driverAmbulances.map(
        (item) => item._id
      );

    if (
      driverAmbulanceIds.length
    ) {

      const existingTrip =
        await Trip.findOne({
          ambulance: {
            $in:
              driverAmbulanceIds,
          },

          status: {
            $in: [
              "requested",
              "waitlisted",
              "matched",
              "dispatched",
              "en_route",
              "arrived_pickup",
              "en_route_hospital",
            ],
          },
        });

      if (existingTrip) {
        return res.status(409).json({
          message:
            "This driver is already assigned to an active trip",
        });
      }
    }

    /*
     * ==========================
     * ASSIGN DRIVER
     * ==========================
     */

    ambulance.driver =
      driver._id;

    ambulance.status =
      "dispatched";

    /*
     * ==========================
     * ASSIGN AMBULANCE
     * ==========================
     */

    trip.ambulance =
      ambulance._id;

    trip.status =
      "dispatched";

    trip.dispatchedAt =
      new Date();

    /*
     * Stop automatic dispatch.
     */

    trip.autoDispatchAt =
      null;

    /*
     * ==========================
     * EVENT LOG
     * ==========================
     */

    trip.events.push({
      type:
        "ambulance:assigned",

      payload: {
        ambulanceId:
          ambulance._id,

        driverId:
          driver._id,
      },

      at: new Date(),
    });

    /*
     * ==========================
     * SAVE
     * ==========================
     */

    await ambulance.save();

    await trip.save();

    /*
     * ==========================
     * POPULATE AMBULANCE
     * ==========================
     */

    await ambulance.populate([
      {
        path: "operator",
        select:
          "name type verified",
      },

      {
        path: "driver",
        select:
          "name email phone",
      },
    ]);

    /*
     * ==========================
     * POPULATE TRIP
     * ==========================
     */

    await trip.populate([
      {
        path: "patient",
        select:
          "name phone email",
      },

      {
        path: "hospital",
        select:
          "name address phone",
      },

      {
        path: "ambulance",

        populate: {
          path: "driver",

          select:
            "name email phone",
        },
      },
    ]);

    /*
     * ==========================
     * SOCKET
     * ==========================
     */

    const io =
      req.app.get("io");

    /*
     * Dispatcher
     */

    io?.to("dispatcher").emit(
      "trip:assigned",
      {
        tripId: trip._id,
        ambulanceId:
          ambulance._id,
        trip,
        ambulance,
      }
    );

    /*
     * Patient
     */

    io?.to(
      `trip:${trip._id}`
    ).emit(
      "trip:status",
      {
        tripId: trip._id,
        status: "dispatched",
        trip,
        ambulance,
      }
    );

    /*
     * Driver
     */

    io?.to(
      `driver:${driver._id}`
    ).emit(
      "trip:assigned",
      {
        tripId: trip._id,
        ambulance,
        trip,
      }
    );

    /*
     * Compatibility event.
     */

    io?.to(
      `trip:${trip._id}`
    ).emit(
      "trip:matched",
      {
        tripId: trip._id,
        status: "dispatched",
        trip,
        ambulance,
      }
    );

    /*
     * ==========================
     * RESPONSE
     * ==========================
     */

    return res.json({
      message:
        "Ambulance and driver assigned successfully",

      trip,

      ambulance,
    });

  } catch (err) {

    console.error(
      "[dispatch] assignment error:",
      err
    );

    return res.status(500).json({
      message:
        "Could not assign ambulance",
    });
  }
}

/*
 * ==========================
 * TRIP CONTACTS + MESSAGES
 * ==========================
 */

async function tripContacts(req, res) {
  try {
    const trip = await Trip.findById(
      req.params.id
    )
      .populate(
        "patient",
        "name phone"
      )
      .populate({
        path: "ambulance",
        populate: {
          path: "driver",
          select: "name phone email",
        },
      });

    if (!trip) {
      return res.status(404).json({
        message: "Trip not found",
      });
    }

    const userId = String(
      req.user.sub
    );

    let allowed = false;

    /*
     * ==========================
     * PATIENT / CAREGIVER
     * ==========================
     */

    if (
      ["patient", "caregiver"].includes(
        req.user.role
      ) &&
      String(trip.patient?._id) ===
        userId
    ) {
      allowed = true;
    }

    /*
     * ==========================
     * DRIVER
     * ==========================
     */

    if (
      req.user.role === "driver" &&
      trip.ambulance?.driver &&
      String(
        trip.ambulance.driver._id
      ) === userId
    ) {
      allowed = true;
    }

    if (!allowed) {
      return res.status(403).json({
        message:
          "You are not allowed to access this trip",
      });
    }

    return res.json({
      tripId: trip._id,

      patient: trip.patient
        ? {
            name: trip.patient.name,
            phone: trip.patient.phone,
          }
        : null,

      driver: trip.ambulance?.driver
        ? {
            name:
              trip.ambulance.driver.name,
            phone:
              trip.ambulance.driver.phone,
          }
        : null,

      messages: trip.messages || [],
    });
  } catch (err) {
    console.error(
      "[dispatch] contacts error:",
      err
    );

    return res.status(500).json({
      message:
        "Could not load trip contacts",
    });
  }
}

/*
 * ==========================
 * GPS UPDATE
 * ==========================
 */

async function updateAmbulanceLocation(
  req,
  res
) {
  try {
    const {
      lng,
      lat,
      heading,
      status,
    } = req.body;

    console.log(
      "[GPS UPDATE]",
      req.params.id,
      lng,
      lat,
      status
    );

    /*
     * ==========================
     * VALIDATE COORDINATES
     * ==========================
     */

    const numericLng = Number(lng);
    const numericLat = Number(lat);

    if (
      !Number.isFinite(numericLng) ||
      !Number.isFinite(numericLat)
    ) {
      return res.status(400).json({
        message:
          "Valid latitude and longitude are required",
      });
    }

    /*
     * ==========================
     * FIND AMBULANCE
     * ==========================
     */

    const ambulance =
      await Ambulance.findById(
        req.params.id
      );

    if (!ambulance) {
      return res.status(404).json({
        message: "Ambulance not found",
      });
    }

    /*
     * ==========================
     * DRIVER SECURITY
     * ==========================
     */

    if (
      req.user.role === "driver" &&
      String(ambulance.driver) !==
        String(req.user.sub)
    ) {
      return res.status(403).json({
        message:
          "You can only update your assigned ambulance",
      });
    }

    /*
     * ==========================
     * UPDATE LOCATION
     * ==========================
     */

    ambulance.location = {
      type: "Point",
      coordinates: [
        numericLng,
        numericLat,
      ],
    };

    ambulance.heading =
      heading !== undefined
        ? heading
        : ambulance.heading;

    ambulance.lastPingAt = new Date();

    if (status) {
      ambulance.status = status;
    }

    await ambulance.save();

    /*
     * ==========================
     * SOCKET
     * ==========================
     */

    const io = req.app.get("io");

    /*
     * Dispatcher
     */

    io?.to("dispatcher").emit(
      "fleet:ping",
      {
        ambulanceId:
          ambulance._id,
        lng: numericLng,
        lat: numericLat,
        heading,
        status:
          ambulance.status,
      }
    );

    /*
     * ==========================
     * FIND ACTIVE TRIP
     * ==========================
     */

    const trip = await Trip.findOne({
      ambulance: ambulance._id,
      status: {
        $nin: [
          "handed_off",
          "cancelled",
        ],
      },
    });

    console.log(
      "[GPS] Ambulance:",
      ambulance.vehicleNumber
    );

    console.log(
      "[GPS] Active trip found:",
      trip?._id || "NONE"
    );

    console.log(
      "[GPS] Trip status:",
      trip?.status || "NONE"
    );

    /*
     * ==========================
     * PATIENT
     * ==========================
     */

    if (trip) {
      io?.to(`trip:${trip._id}`).emit(
        "trip:location",
        {
          tripId: trip._id,
          lng: numericLng,
          lat: numericLat,
          heading,
        }
      );
    }

    return res.json({
      ambulance,
    });
  } catch (err) {
    console.error(
      "[dispatch] GPS error:",
      err
    );

    return res.status(500).json({
      message: "Could not update GPS",
    });
  }
}

/*
 * ==========================
 * TRIP STATUS
 * ==========================
 */

async function updateTripStatus(
  req,
  res
) {
  try {
    const {
      status,
      hospital,
    } = req.body;

    /*
     * ==========================
     * VALID STATUS
     * ==========================
     */

    const allowedStatuses = [
      "requested",
      "waitlisted",
      "matched",
      "dispatched",
      "en_route",
      "arrived_pickup",
      "en_route_hospital",
      "handed_off",
      "cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid trip status",
      });
    }

    /*
     * ==========================
     * FIND TRIP
     * ==========================
     */

    const trip =
      await Trip.findById(
        req.params.id
      );

    if (!trip) {
      return res.status(404).json({
        message: "Trip not found",
      });
    }

    /*
     * ==========================
     * PATIENT SECURITY
     * ==========================
     */

    if (
      req.user.role === "patient" &&
      String(trip.patient) !==
        String(req.user.sub)
    ) {
      return res.status(403).json({
        message:
          "You can only cancel your own trip",
      });
    }

    /*
     * ==========================
     * DRIVER SECURITY
     * ==========================
     */

    if (
      req.user.role === "driver"
    ) {
      if (!trip.ambulance) {
        return res.status(403).json({
          message:
            "No ambulance is assigned to this trip",
        });
      }

      const ambulance =
        await Ambulance.findById(
          trip.ambulance
        );

      if (!ambulance) {
        return res.status(404).json({
          message:
            "Assigned ambulance not found",
        });
      }

      if (
        String(ambulance.driver) !==
        String(req.user.sub)
      ) {
        return res.status(403).json({
          message:
            "You can only update your assigned trip",
        });
      }
    }

    /*
     * ==========================
     * CANCEL TRIP
     * ==========================
     */

    if (
      status === "cancelled"
    ) {
      trip.status = "cancelled";

      /*
       * Release ambulance + driver.
       */

      if (trip.ambulance) {
        await Ambulance.findByIdAndUpdate(
          trip.ambulance,
          {
            status: "idle",
            driver: null,
          }
        );
      }

      trip.events.push({
        type: "status:cancelled",
        at: new Date(),
      });

      await trip.save();

      /*
       * Populate updated trip.
       */

      await trip.populate([
        {
          path: "patient",
          select: "name phone email",
        },
        {
          path: "hospital",
          select: "name address phone",
        },
        {
          path: "ambulance",
          populate: {
            path: "driver",
            select: "name email phone",
          },
        },
      ]);

      const io =
        req.app.get("io");

      /*
       * Patient.
       */

      io?.to(
        `trip:${trip._id}`
      ).emit(
        "trip:status",
        {
          tripId: trip._id,
          status: "cancelled",
          trip,
        }
      );

      /*
       * Dispatcher.
       */

      io?.to("dispatcher").emit(
        "trip:status",
        {
          tripId: trip._id,
          status: "cancelled",
          trip,
        }
      );

      /*
       * Fresh fleet.
       */

      const fleetAmbulances =
        await Ambulance.find({
          status: {
            $ne: "offline",
          },
        })
          .populate(
            "operator",
            "name type"
          )
          .populate(
            "driver",
            "name email phone"
          );

      io?.to("dispatcher").emit(
        "fleet:update",
        {
          ambulances:
            fleetAmbulances,
        }
      );

      return res.json({
        trip,
      });
    }

    /*
     * ==========================
     * NORMAL STATUS UPDATE
     * ==========================
     */

    trip.status = status;

    /*
     * Update hospital.
     */

    if (hospital) {
      trip.hospital = hospital;
    }

    /*
     * ==========================
     * ARRIVED PICKUP
     * ==========================
     */

    if (
      status === "arrived_pickup"
    ) {
      trip.arrivedPickupAt =
        new Date();
    }

    /*
     * ==========================
     * HANDED OFF / COMPLETE
     * ==========================
     *
     * This is the important part.
     *
     * When dispatcher presses
     * "Complete & release":
     *
     * Trip -> handed_off
     * Ambulance -> idle
     * Driver -> unassigned
     */

    if (
      status === "handed_off"
    ) {
      trip.handedOffAt =
        new Date();

      if (trip.ambulance) {
        await Ambulance.findByIdAndUpdate(
          trip.ambulance,
          {
            status: "idle",
            driver: null,
          }
        );
      }
    }

    /*
     * ==========================
     * EVENT LOG
     * ==========================
     */

    trip.events.push({
      type: `status:${status}`,
      at: new Date(),
    });

    await trip.save();

    /*
     * ==========================
     * POPULATE UPDATED TRIP
     * ==========================
     */

    await trip.populate([
      {
        path: "patient",
        select: "name phone email",
      },
      {
        path: "hospital",
        select: "name address phone",
      },
      {
        path: "ambulance",
        populate: {
          path: "driver",
          select: "name email phone",
        },
      },
    ]);

    const io =
      req.app.get("io");

    /*
     * ==========================
     * PATIENT
     * ==========================
     */

    io?.to(
      `trip:${trip._id}`
    ).emit(
      "trip:status",
      {
        tripId: trip._id,
        status,
        trip,
      }
    );

    /*
     * ==========================
     * DISPATCHER
     * ==========================
     */

    io?.to("dispatcher").emit(
      "trip:status",
      {
        tripId: trip._id,
        status,
        trip,
      }
    );

    /*
     * ==========================
     * REFRESH FLEET
     * ==========================
     *
     * Especially important after
     * handed_off.
     */

    if (
      status === "handed_off"
    ) {
      const fleetAmbulances =
        await Ambulance.find({
          status: {
            $ne: "offline",
          },
        })
          .populate(
            "operator",
            "name type"
          )
          .populate(
            "driver",
            "name email phone"
          );

      io?.to("dispatcher").emit(
        "fleet:update",
        {
          ambulances:
            fleetAmbulances,
        }
      );

      /*
       * Also emit the alternate
       * fleet event used by the
       * updated dashboard.
       */

      io?.to("dispatcher").emit(
        "fleet:updated",
        {
          ambulances:
            fleetAmbulances,
        }
      );
    }

    /*
     * ==========================
     * HOSPITAL
     * ==========================
     */

    if (trip.hospital) {
      io?.to(
        `hospital:${
          trip.hospital._id ||
          trip.hospital
        }`
      ).emit(
        "hospital:pre_alert",
        {
          trip,
        }
      );
    }

    /*
     * ==========================
     * RESPONSE
     * ==========================
     */

    return res.json({
      trip,
    });
  } catch (err) {
    console.error(
      "[dispatch] status error:",
      err
    );

    return res.status(500).json({
      message:
        "Could not update trip status",
    });
  }
}

/*
 * ==========================
 * EXPORTS
 * ==========================
 */

module.exports = {
  fleet,
  drivers,
  activeTrips,
  assignAmbulance,
  driverActiveTrip,
  tripContacts,
  updateAmbulanceLocation,
  updateTripStatus,
};