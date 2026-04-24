const ApiError = require("../utils/api-error.util");
const slugify = require("../utils/slugify.util");
const { normalizePagination, buildPaginationMeta } = require("../utils/pagination.util");
const cacheService = require("./cache.service");
const productRepository = require("../repositories/product.repository");

class ProductService {
  async createProduct(payload) {
    const slug = payload.slug ? slugify(payload.slug) : slugify(payload.title);
    const existing = await productRepository.findBySlug(slug);

    if (existing) {
      throw new ApiError(409, "PRODUCT_SLUG_EXISTS", "A product with this slug already exists.");
    }

    const product = await productRepository.create({
      ...payload,
      slug
    });

    await cacheService.invalidateProductQueries();
    return product.toObject();
  }

  async updateProduct(productId, payload) {
    const existing = await productRepository.findById(productId);
    if (!existing || !existing.isActive) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    const updatePayload = { ...payload };
    if (payload.slug || payload.title) {
      const nextSlug = slugify(payload.slug || payload.title);
      const sameSlug = existing.slug === nextSlug;
      const slugOwner = await productRepository.findBySlug(nextSlug);

      if (!sameSlug && slugOwner) {
        throw new ApiError(409, "PRODUCT_SLUG_EXISTS", "A product with this slug already exists.");
      }

      updatePayload.slug = nextSlug;
    }

    const updated = await productRepository.updateById(productId, updatePayload);
    await cacheService.invalidateProductQueries();
    return updated.toObject();
  }

  async deleteProduct(productId) {
    const deleted = await productRepository.softDeleteById(productId);

    if (!deleted) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    await cacheService.invalidateProductQueries();
    return { id: deleted.id, deletedAt: deleted.deletedAt };
  }

  async getProductById(productId) {
    const product = await productRepository.findPublicById(productId);

    if (!product) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    return product;
  }

  async listProducts(query) {
    const pagination = normalizePagination(query);
    const filters = {
      search: query.q?.trim() || "",
      category: query.category?.trim() || "",
      inStock: query.inStock === "true",
      sortBy: query.sort || (query.q ? "relevance" : "newest"),
      minPrice: query.minPrice !== undefined ? Number(query.minPrice) : undefined,
      maxPrice: query.maxPrice !== undefined ? Number(query.maxPrice) : undefined
    };

    // This cache layer is what makes large browse traffic manageable. Even under
    // 10,000 concurrent users, identical product/search requests collapse into a
    // single MongoDB read followed by many cheap Redis hits.
    const result = await cacheService.rememberProductQuery(
      filters.search ? "search" : "list",
      { filters, pagination },
      () => productRepository.searchPublic(filters, pagination)
    );

    return {
      items: result.items,
      meta: buildPaginationMeta({
        page: pagination.page,
        limit: pagination.limit,
        total: result.total
      })
    };
  }
}

module.exports = new ProductService();
