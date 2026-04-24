const RefreshToken = require("../models/RefreshToken");

class RefreshTokenRepository {
  async create(payload) {
    return RefreshToken.create(payload);
  }

  async findActiveByJti(jti) {
    return RefreshToken.findOne({
      jti,
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    });
  }

  async revokeByJti(jti, replacedByJti = null) {
    return RefreshToken.findOneAndUpdate(
      { jti, revokedAt: null },
      { revokedAt: new Date(), replacedByJti },
      { new: true }
    );
  }

  async revokeAllForUser(userId) {
    return RefreshToken.updateMany(
      { user: userId, revokedAt: null },
      { revokedAt: new Date() }
    );
  }
}

module.exports = new RefreshTokenRepository();
