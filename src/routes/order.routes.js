const express = require("express");
const { z } = require("zod");
const orderController = require("../controllers/order.controller");
const asyncHandler = require("../utils/async-handler.util");
const validate = require("../middlewares/validate.middleware");
const { authenticate, authorizeRoles } = require("../middlewares/auth.middleware");
const requireIdempotencyKey = require("../middlewares/idempotency.middleware");
const { orderLimiter } = require("../middlewares/rate-limit.middleware");

const router = express.Router();

const orderBodySchema = z.object({
  shippingAddress: z.object({
    fullName: z.string().min(2).max(120),
    line1: z.string().min(3).max(180),
    line2: z.string().max(180).optional().default(""),
    city: z.string().min(2).max(120),
    state: z.string().min(2).max(120),
    postalCode: z.string().min(3).max(20),
    country: z.string().min(2).max(120)
  }),
  paymentMethod: z.enum(["card", "cod"]).default("card")
});

const createOrderSchema = z.object({
  body: orderBodySchema,
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

const listSchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    status: z.string().optional()
  }),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

const orderIdSchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({}).passthrough(),
  params: z.object({
    orderId: z.string().min(1)
  }),
  headers: z.object({}).passthrough()
});

router.use(authenticate);

router.post(
  "/",
  orderLimiter,
  requireIdempotencyKey,
  validate(createOrderSchema),
  asyncHandler(orderController.create)
);

router.get("/", validate(listSchema), asyncHandler(orderController.listMine));
router.get(
  "/admin/all",
  authorizeRoles("admin"),
  validate(listSchema),
  asyncHandler(orderController.listAll)
);
router.get("/:orderId", validate(orderIdSchema), asyncHandler(orderController.getMine));

module.exports = router;
