const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const ApiError = require("../utils/api-error.util");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken
} = require("../utils/token.util");
const userRepository = require("../repositories/user.repository");
const refreshTokenRepository = require("../repositories/refresh-token.repository");

class AuthService {
  async register(payload, context = {}) {
    const existingUser = await userRepository.findByEmail(payload.email);
    if (existingUser) {
      throw new ApiError(409, "EMAIL_ALREADY_IN_USE", "Email is already registered.");
    }

    const passwordHash = await bcrypt.hash(payload.password, env.BCRYPT_SALT_ROUNDS);

    const user = await userRepository.create({
      name: payload.name,
      email: payload.email.toLowerCase(),
      passwordHash,
      role: payload.role || "user"
    });

    const tokens = await this.issueTokenPair(user, context);

    return {
      user: user.toSafeObject(),
      tokens
    };
  }

  async login(payload, context = {}) {
    const user = await userRepository.findByEmail(payload.email);

    if (!user) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    const passwordMatches = await bcrypt.compare(payload.password, user.passwordHash);
    if (!passwordMatches) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    await userRepository.updateLastLogin(user.id);
    const tokens = await this.issueTokenPair(user, context);

    return {
      user: user.toSafeObject(),
      tokens
    };
  }

  async refreshSession(refreshToken, context = {}) {
    let payload;

    try {
      payload = verifyRefreshToken(refreshToken);
    } catch (error) {
      throw new ApiError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired.");
    }

    const storedToken = await refreshTokenRepository.findActiveByJti(payload.jti);
    if (!storedToken) {
      throw new ApiError(401, "REFRESH_TOKEN_REVOKED", "Refresh token has been revoked.");
    }

    const user = await userRepository.findById(payload.sub);
    if (!user) {
      throw new ApiError(404, "USER_NOT_FOUND", "User account no longer exists.");
    }

    // Rotation closes the replay window for stolen refresh tokens.
    const nextTokens = await this.issueTokenPair(user, context);
    await refreshTokenRepository.revokeByJti(payload.jti, jwt.decode(nextTokens.refreshToken).jti);

    return {
      user: user.toSafeObject(),
      tokens: nextTokens
    };
  }

  async logout(refreshToken) {
    let payload;

    try {
      payload = verifyRefreshToken(refreshToken);
    } catch (error) {
      return;
    }

    await refreshTokenRepository.revokeByJti(payload.jti);
  }

  async getProfile(userId) {
    const user = await userRepository.findById(userId);

    if (!user) {
      throw new ApiError(404, "USER_NOT_FOUND", "User not found.");
    }

    return user.toSafeObject();
  }

  async issueTokenPair(user, context = {}) {
    const accessToken = signAccessToken(user);
    const { token: refreshToken, jti } = signRefreshToken(user);
    const decoded = jwt.decode(refreshToken);

    await refreshTokenRepository.create({
      user: user.id || user._id,
      jti,
      expiresAt: new Date(decoded.exp * 1000),
      userAgent: context.userAgent || null,
      ipAddress: context.ipAddress || null
    });

    return {
      accessToken,
      refreshToken
    };
  }
}

module.exports = new AuthService();
