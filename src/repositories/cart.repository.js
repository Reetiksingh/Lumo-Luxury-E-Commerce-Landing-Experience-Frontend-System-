const Cart = require("../models/Cart");

class CartRepository {
  async findOrCreateByUserId(userId, options = {}) {
    const query = Cart.findOne({ user: userId });

    if (options.session) {
      query.session(options.session);
    }

    let cart = await query;

    if (!cart) {
      cart = new Cart({ user: userId, items: [] });
      await cart.save({ session: options.session });
    }

    return cart;
  }

  async findByUserIdPopulated(userId, options = {}) {
    const query = Cart.findOne({ user: userId }).populate({
      path: "items.product",
      select: "title slug price stock isActive images category description"
    });

    if (options.session) {
      query.session(options.session);
    }

    return query;
  }

  async save(cart, options = {}) {
    return cart.save({ session: options.session });
  }

  async clearCart(userId, options = {}) {
    return Cart.findOneAndUpdate(
      { user: userId },
      { $set: { items: [] } },
      { new: true, session: options.session }
    );
  }
}

module.exports = new CartRepository();
