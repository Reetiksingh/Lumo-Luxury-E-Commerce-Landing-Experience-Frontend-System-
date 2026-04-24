const authService = require("../services/auth.service");
const { sendSuccess } = require("../utils/response.util");

class AuthController {
  async register(req, res) {
    const result = await authService.register(req.body, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip
    });

    return sendSuccess(res, {
      statusCode: 201,
      data: result
    });
  }

  async login(req, res) {
    const result = await authService.login(req.body, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip
    });

    return sendSuccess(res, {
      data: result
    });
  }

  async refresh(req, res) {
    const result = await authService.refreshSession(req.body.refreshToken, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip
    });

    return sendSuccess(res, {
      data: result
    });
  }

  async logout(req, res) {
    await authService.logout(req.body.refreshToken);
    return res.status(204).send();
  }

  async me(req, res) {
    const user = await authService.getProfile(req.user.id);
    return sendSuccess(res, { data: user });
  }
}

module.exports = new AuthController();
