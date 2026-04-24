const Product = require("../models/Product");

class ProductRepository {
  async create(payload) {
    return Product.create(payload);
  }

  async findById(productId) {
    return Product.findById(productId);
  }

  async findPublicById(productId) {
    return Product.findOne({ _id: productId, isActive: true }).lean();
  }

  async findBySlug(slug) {
    return Product.findOne({ slug });
  }

  async updateById(productId, payload) {
    return Product.findByIdAndUpdate(productId, payload, {
      new: true,
      runValidators: true
    });
  }

  async softDeleteById(productId) {
    return Product.findByIdAndUpdate(
      productId,
      { isActive: false, deletedAt: new Date() },
      { new: true }
    );
  }

  async searchPublic(filters, pagination) {
    const query = { isActive: true };
    const projection = {};
    let sort = { createdAt: -1 };

    if (filters.category) query.category = filters.category;
    if (filters.inStock) query.stock = { ...(query.stock || {}), $gt: 0 };
    if (filters.minPrice !== undefined) {
      query.price = { ...(query.price || {}), $gte: filters.minPrice };
    }
    if (filters.maxPrice !== undefined) {
      query.price = { ...(query.price || {}), $lte: filters.maxPrice };
    }

    if (filters.search) {
      query.$text = { $search: filters.search };
      projection.score = { $meta: "textScore" };
    }

    switch (filters.sortBy) {
      case "price_asc":
        sort = { price: 1, _id: 1 };
        break;
      case "price_desc":
        sort = { price: -1, _id: 1 };
        break;
      case "oldest":
        sort = { createdAt: 1 };
        break;
      case "relevance":
        if (filters.search) {
          sort = { score: { $meta: "textScore" }, createdAt: -1 };
        }
        break;
      default:
        sort = { createdAt: -1 };
    }

    const cursor = Product.find(query, projection)
      .sort(sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean();

    const [items, total] = await Promise.all([
      cursor,
      Product.countDocuments(query)
    ]);

    return { items, total };
  }

  async decrementStockIfAvailable(productId, quantity, session) {
    return Product.updateOne(
      {
        _id: productId,
        isActive: true,
        stock: { $gte: quantity }
      },
      {
        $inc: { stock: -quantity }
      },
      { session }
    );
  }
}

module.exports = new ProductRepository();
