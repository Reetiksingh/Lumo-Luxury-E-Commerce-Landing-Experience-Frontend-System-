const express = require("express");
const { z } = require("zod");
const cartController = require("../controllers/cart.controller");
const asyncHandler = require("../utils/async-handler.util");
const validate = require("../middlewares/validate.middleware");
const { authenticate } = require("../middlewares/auth.middleware");

const router = express.Router();

const addItemSchema = z.object({
  body: z.object({
    productId: z.string().min(1),
    quantity: z.coerce.number().int().positive()
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

const updateItemSchema = z.object({
  body: z.object({
    quantity: z.coerce.number().int()
  }),
  query: z.object({}).passthrough(),
  params: z.object({
    productId: z.string().min(1)
  }),
  headers: z.object({}).passthrough()
});

const itemParamSchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({}).passthrough(),
  params: z.object({
    productId: z.string().min(1)
  }),
  headers: z.object({}).passthrough()
});

const emptySchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

router.use(authenticate);

router.get("/", validate(emptySchema), asyncHandler(cartController.getCart));
router.post("/items", validate(addItemSchema), asyncHandler(cartController.addItem));
router.patch(
  "/items/:productId",
  validate(updateItemSchema),
  asyncHandler(cartController.updateItem)
);
router.delete(
  "/items/:productId",
  validate(itemParamSchema),
  asyncHandler(cartController.removeItem)
);
router.delete("/", validate(emptySchema), asyncHandler(cartController.clearCart));

module.exports = router;
