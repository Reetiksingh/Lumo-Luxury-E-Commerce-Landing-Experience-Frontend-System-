const cartService = require("../services/cart.service");
const { sendSuccess } = require("../utils/response.util");

class CartController {
  async getCart(req, res) {
    const cart = await cartService.getCart(req.user.id);
    return sendSuccess(res, { data: cart });
  }

  async addItem(req, res) {
    const cart = await cartService.addItem(req.user.id, req.body);
    return sendSuccess(res, { data: cart });
  }

  async updateItem(req, res) {
    const cart = await cartService.updateItem(
      req.user.id,
      req.params.productId,
      req.body.quantity
    );

    return sendSuccess(res, { data: cart });
  }

  async removeItem(req, res) {
    const cart = await cartService.removeItem(req.user.id, req.params.productId);
    return sendSuccess(res, { data: cart });
  }

  async clearCart(req, res) {
    const cart = await cartService.clearCart(req.user.id);
    return sendSuccess(res, { data: cart });
  }
}

module.exports = new CartController();
