const express = require("express");
const { z } = require("zod");
const authController = require("../controllers/auth.controller");
const asyncHandler = require("../utils/async-handler.util");
const validate = require("../middlewares/validate.middleware");
const { authenticate } = require("../middlewares/auth.middleware");

const router = express.Router();

const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().email(),
    password: z.string().min(8).max(128)
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8).max(128)
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10)
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
  headers: z.object({}).passthrough()
});

router.post("/register", validate(registerSchema), asyncHandler(authController.register));
router.post("/login", validate(loginSchema), asyncHandler(authController.login));
router.post("/refresh", validate(refreshSchema), asyncHandler(authController.refresh));
router.post("/logout", validate(refreshSchema), asyncHandler(authController.logout));
router.get("/me", authenticate, asyncHandler(authController.me));

module.exports = router;
