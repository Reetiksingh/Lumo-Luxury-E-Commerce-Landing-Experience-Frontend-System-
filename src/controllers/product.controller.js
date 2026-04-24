const productService = require("../services/product.service");
const { sendSuccess } = require("../utils/response.util");

class ProductController {
  async list(req, res) {
    const result = await productService.listProducts(req.query);
    return sendSuccess(res, { data: result.items, meta: result.meta });
  }

  async getById(req, res) {
    const product = await productService.getProductById(req.params.productId);
    return sendSuccess(res, { data: product });
  }

  async create(req, res) {
    const product = await productService.createProduct(req.body);
    return sendSuccess(res, { statusCode: 201, data: product });
  }

  async update(req, res) {
    const product = await productService.updateProduct(req.params.productId, req.body);
    return sendSuccess(res, { data: product });
  }

  async remove(req, res) {
    const result = await productService.deleteProduct(req.params.productId);
    return sendSuccess(res, { data: result });
  }
}

module.exports = new ProductController();
