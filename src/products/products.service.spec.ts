import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Model } from 'mongoose';
import type { BrandsService } from '../brands/brands.service.js';
import { ProductsService } from './products.service.js';
import type { ProductDocument } from './schemas/product.schema.js';

describe('ProductsService', () => {
  let productsService: ProductsService;
  let productModel: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
  };
  let brandsService: { findOne: ReturnType<typeof vi.fn> };

  const validBrandId = '6766a1b2c3d4e5f60718294b';
  const validProductId = '6766a1b2c3d4e5f60718295c';

  beforeEach(() => {
    productModel = {
      findOne: vi.fn(),
      create: vi.fn(),
      findById: vi.fn(),
    };
    brandsService = {
      findOne: vi.fn().mockResolvedValue({ _id: validBrandId, name: 'Al-Oud' }),
    };

    productsService = new ProductsService(
      productModel as unknown as Model<ProductDocument>,
      brandsService as unknown as BrandsService,
    );
  });

  it('should throw BadRequestException when image is missing on create', async () => {
    await expect(
      productsService.create({
        name: 'Royal Oud 100ml',
        code: 'OUD-001',
        brand: validBrandId,
        priceOut: 450,
        priceIn: 250,
      }),
    ).rejects.toThrow(new BadRequestException('Product image (img) is required'));
  });

  it('should throw ConflictException when product code already exists', async () => {
    productModel.findOne.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve({ _id: validProductId }) }),
    });

    await expect(
      productsService.create({
        name: 'Royal Oud 100ml',
        img: '/uploads/products/test.png',
        code: 'OUD-001',
        brand: validBrandId,
        priceOut: 450,
        priceIn: 250,
      }),
    ).rejects.toThrow(
      new ConflictException('A product with this code already exists'),
    );
  });

  it('should throw NotFoundException when brand does not exist', async () => {
    brandsService.findOne.mockRejectedValue(
      new NotFoundException(`Brand with ID "${validBrandId}" not found`),
    );

    await expect(
      productsService.create({
        name: 'Royal Oud 100ml',
        img: '/uploads/products/test.png',
        code: 'OUD-001',
        brand: validBrandId,
        priceOut: 450,
        priceIn: 250,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should create and return populated product', async () => {
    const populatedProduct = {
      _id: validProductId,
      name: 'Royal Oud 100ml',
      img: '/uploads/products/test.png',
      code: 'OUD-001',
      brand: {
        _id: validBrandId,
        name: 'Al-Oud',
        img: '/uploads/brands/oud.png',
      },
      priceOut: 450,
      priceIn: 250,
      isPublished: true,
    };

    productModel.findOne.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve(null) }),
    });
    productModel.create.mockResolvedValue({ _id: validProductId });
    productModel.findById.mockReturnValue({
      populate: () => ({
        lean: () => ({ exec: () => Promise.resolve(populatedProduct) }),
      }),
    });

    const result = await productsService.create({
      name: 'Royal Oud 100ml',
      img: '/uploads/products/test.png',
      code: 'OUD-001',
      brand: validBrandId,
      priceOut: 450,
      priceIn: 250,
    });

    expect(brandsService.findOne).toHaveBeenCalledWith(validBrandId);
    expect(result).toEqual(populatedProduct);
  });
});
