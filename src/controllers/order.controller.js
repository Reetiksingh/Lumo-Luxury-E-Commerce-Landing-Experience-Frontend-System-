const orderService = require("../services/order.service");
const { sendSuccess } = require("../utils/response.util");

class OrderController {
  async create(req, res) {
    const result = await orderService.placeOrder(
      req.user.id,
      req.body,
      req.idempotencyKey
    );

    return sendSuccess(res, {
      statusCode: result.replayed ? 200 : 201,
      data: result.order,
      meta: {
        replayed: result.replayed
      }
    });
  }

  async listMine(req, res) {
    const result = await orderService.listUserOrders(req.user.id, req.query);
    return sendSuccess(res, { data: result.items, meta: result.meta });
  }

  async getMine(req, res) {
    const order = await orderService.getOrderForUser(req.user.id, req.params.orderId);
    return sendSuccess(res, { data: order });
  }

  async listAll(req, res) {
    const result = await orderService.listAllOrders(req.query);
    return sendSuccess(res, { data: result.items, meta: result.meta });
  }
}

module.exports = new OrderController();
