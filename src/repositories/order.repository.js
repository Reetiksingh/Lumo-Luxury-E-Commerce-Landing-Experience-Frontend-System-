const Order = require("../models/Order");
const { normalizePagination } = require("../utils/pagination.util");

class OrderRepository {
  async create(payload, options = {}) {
    const [order] = await Order.create([payload], options);
    return order;
  }

  async findById(orderId) {
    return Order.findById(orderId);
  }

  async findByIdForUser(orderId, userId) {
    return Order.findOne({ _id: orderId, user: userId }).lean();
  }

  async findUserOrders(userId, query = {}) {
    const pagination = normalizePagination(query);
    const filter = { user: userId };

    const [items, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    return { items, total, pagination };
  }

  async findAll(query = {}) {
    const pagination = normalizePagination(query);
    const filter = {};

    if (query.status) {
      filter.status = query.status;
    }

    const [items, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    return { items, total, pagination };
  }

  async updateStatus(orderId, status, extra = {}) {
    return Order.findByIdAndUpdate(
      orderId,
      { status, ...extra },
      { new: true }
    );
  }
}

module.exports = new OrderRepository();
