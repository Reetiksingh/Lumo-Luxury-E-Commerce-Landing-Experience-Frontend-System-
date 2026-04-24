const express = require("express");
const { z } = require("zod");
const productController = require("../controllers/product.controller");
const asyncHandler = require("../utils/async-handler.util");
const validate = require("../middlewares/validate.middleware");
const { authenticate, authorizeRoles } = require("../middlewares/auth.middleware");

const router = express.Router();

const baseSchema = {
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
};

const listSchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({
    q: z.string().optional(),
    category: z.string().optional(),
    inStock: z.enum(["true", "false"]).optional(),
    sort: z.enum(["newest", "oldest", "price_asc", "price_desc", "relevance"]).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional()
  }),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

const productBodySchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().optional(),
  description: z.string().min(10),
  category: z.string().trim().min(2),
  fragranceProfile: z.array(z.string()).default([]),
  price: z.coerce.number().nonnegative(),
  currency: z.string().length(3).optional(),
  stock: z.coerce.number().int().nonnegative(),
  images: z.array(z.string().url()).default([]),
  isActive: z.boolean().optional()
});

const createSchema = z.object({
  ...baseSchema,
  body: productBodySchema
});

const updateSchema = z.object({
  ...baseSchema,
  params: z.object({
    productId: z.string().min(1)
  }),
  body: productBodySchema.partial()
});

const idParamSchema = z.object({
  ...baseSchema,
  body: z.object({}).passthrough(),
  params: z.object({
    productId: z.string().min(1)
  })
});

router.get("/", validate(listSchema), asyncHandler(productController.list));
router.get("/:productId", validate(idParamSchema), asyncHandler(productController.getById));

router.post(
  "/",
  authenticate,
  authorizeRoles("admin"),
  validate(createSchema),
  asyncHandler(productController.create)
);

router.put(
  "/:productId",
  authenticate,
  authorizeRoles("admin"),
  validate(updateSchema),
  asyncHandler(productController.update)
);

router.delete(
  "/:productId",
  authenticate,
  authorizeRoles("admin"),
  validate(idParamSchema),
  asyncHandler(productController.remove)
);

module.exports = router;
