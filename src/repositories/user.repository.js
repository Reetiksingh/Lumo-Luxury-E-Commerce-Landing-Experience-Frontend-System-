const User = require("../models/User");

class UserRepository {
  async create(payload, options = {}) {
    const [user] = await User.create([payload], options);
    return user;
  }

  async findByEmail(email) {
    return User.findOne({ email: email.toLowerCase() });
  }

  async findById(userId) {
    return User.findById(userId);
  }

  async updateLastLogin(userId, date = new Date()) {
    return User.findByIdAndUpdate(userId, { lastLoginAt: date }, { new: true });
  }
}

module.exports = new UserRepository();
