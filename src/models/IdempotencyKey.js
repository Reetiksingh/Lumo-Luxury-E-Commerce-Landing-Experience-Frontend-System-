const mongoose = require("mongoose");

const idempotencyKeySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    keyHash: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ["SUCCEEDED"],
      default: "SUCCEEDED"
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true
    },
    requestFingerprint: {
      type: String,
      required: true
    },
    responseSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

idempotencyKeySchema.index({ user: 1, keyHash: 1 }, { unique: true });

module.exports = mongoose.model("IdempotencyKey", idempotencyKeySchema);
