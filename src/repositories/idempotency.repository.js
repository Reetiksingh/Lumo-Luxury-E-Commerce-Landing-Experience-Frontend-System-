const IdempotencyKey = require("../models/IdempotencyKey");

class IdempotencyRepository {
  async findByUserAndKeyHash(userId, keyHash) {
    return IdempotencyKey.findOne({ user: userId, keyHash });
  }

  async create(payload, options = {}) {
    const [record] = await IdempotencyKey.create([payload], options);
    return record;
  }
}

module.exports = new IdempotencyRepository();
