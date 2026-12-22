import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Model } from 'mongoose';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface.js';
import type { BrandsService } from '../brands/brands.service.js';
import { RoleOfSale } from '../users/enums/role-of-sale.enum.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { ProductType } from './enums/product-type.enum.js';
import { ProductsService } from './products.service.js';
import type { ProductDocument } from './schemas/product.schema.js';

describe('ProductsService', () => {
  let productsService: ProductsService;
  let productModel: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    findByIdAndUpdate: ReturnType<typeof vi.fn>;
  };
  let brandsService: { findOne: ReturnType<typeof vi.fn> };

  const validBrandId = '6766a1b2c3d4e5f60718294b';
  const validProductId = '6766a1b2c3d4e5f60718295c';

  const adminUser: JwtPayload = {
    sub: '6766a1b2c3d4e5f60718293a',
    phone: '01012345678',
    role: UserRole.ADMIN,
    roleOfSale: RoleOfSale.WHOLESALE_AND_RETAIL,
  };

  const employeeUser: JwtPayload = {
    sub: '6766a1b2c3d4e5f60718293b',
    phone: '01098765432',
    role: UserRole.EMPLOYEE,
    roleOfSale: RoleOfSale.RETAIL_ONLY,
  };

  beforeEach(() => {
    productModel = {
      findOne: vi.fn(),
      create: vi.fn(),
      findById: vi.fn(),
      findByIdAndUpdate: vi.fn(),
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
      productsService.create(
        {
          name: 'Royal Oud 100ml',
          code: 'OUD-001',
          brand: validBrandId,
          type: ProductType.PER_UNIT,
          priceOut: 450,
          priceIn: 250,
        },
        adminUser,
      ),
    ).rejects.toThrow(new BadRequestException('Product image (img) is required'));
  });

  it('should throw ConflictException when product code already exists', async () => {
    productModel.findOne.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve({ _id: validProductId }) }),
    });

    await expect(
      productsService.create(
        {
          name: 'Royal Oud 100ml',
          img: '/uploads/products/test.png',
          code: 'OUD-001',
          brand: validBrandId,
          type: ProductType.PER_UNIT,
          priceOut: 450,
          priceIn: 250,
        },
        adminUser,
      ),
    ).rejects.toThrow(
      new ConflictException('A product with this code already exists'),
    );
  });

  it('should throw NotFoundException when brand does not exist', async () => {
    brandsService.findOne.mockRejectedValue(
      new NotFoundException(`Brand with ID "${validBrandId}" not found`),
    );

    await expect(
      productsService.create(
        {
          name: 'Royal Oud 100ml',
          img: '/uploads/products/test.png',
          code: 'OUD-001',
          brand: validBrandId,
          type: ProductType.PER_GRAM,
          priceOut: 450,
          priceIn: 250,
        },
        adminUser,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('should force isPublished=false when employee creates a product even if true was sent', async () => {
    const populatedProduct = {
      _id: validProductId,
      name: 'Cambodi Oud',
      img: '/uploads/products/test.png',
      code: 'OUD-002',
      brand: {
        _id: validBrandId,
        name: 'Al-Oud',
        img: '/uploads/brands/oud.png',
      },
      type: ProductType.PER_GRAM,
      priceOut: 120,
      priceIn: 80,
      isPublished: false,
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

    const result = await productsService.create(
      {
        name: 'Cambodi Oud',
        img: '/uploads/products/test.png',
        code: 'OUD-002',
        brand: validBrandId,
        type: ProductType.PER_GRAM,
        priceOut: 120,
        priceIn: 80,
        isPublished: true,
      },
      employeeUser,
    );

    expect(productModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: ProductType.PER_GRAM,
        isPublished: false,
      }),
    );
    expect(result).toEqual(populatedProduct);
  });

  it('should block employee from changing isPublished on update with ForbiddenException', async () => {
    await expect(
      productsService.update(
        validProductId,
        { isPublished: true },
        employeeUser,
      ),
    ).rejects.toThrow(
      new ForbiddenException(
        'Only admins can change product publish status (isPublished)',
      ),
    );
  });

  it('should allow employee to update other product fields without touching isPublished', async () => {
    const existingProduct = {
      _id: validProductId,
      name: 'Old Name',
      code: 'OUD-002',
      img: '/uploads/products/old.png',
      type: ProductType.PER_UNIT,
      isPublished: false,
    };
    const updatedProduct = {
      ...existingProduct,
      name: 'New Name',
      type: ProductType.PER_GRAM,
    };

    productModel.findById.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve(existingProduct) }),
    });
    productModel.findByIdAndUpdate.mockReturnValue({
      populate: () => ({
        lean: () => ({ exec: () => Promise.resolve(updatedProduct) }),
      }),
    });

    const result = await productsService.update(
      validProductId,
      { name: 'New Name', type: ProductType.PER_GRAM },
      employeeUser,
    );

    expect(result).toEqual(updatedProduct);
  });

  it('should allow admin to publish a product via update', async () => {
    const existingProduct = {
      _id: validProductId,
      name: 'Cambodi Oud',
      code: 'OUD-002',
      img: '/uploads/products/old.png',
      type: ProductType.PER_GRAM,
      isPublished: false,
    };
    const publishedProduct = { ...existingProduct, isPublished: true };

    productModel.findById.mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve(existingProduct) }),
    });
    productModel.findByIdAndUpdate.mockReturnValue({
      populate: () => ({
        lean: () => ({ exec: () => Promise.resolve(publishedProduct) }),
      }),
    });

    const result = await productsService.update(
      validProductId,
      { isPublished: true },
      adminUser,
    );

    expect(productModel.findByIdAndUpdate).toHaveBeenCalledWith(
      validProductId,
      expect.objectContaining({ isPublished: true }),
      expect.any(Object),
    );
    expect(result).toEqual(publishedProduct);
  });
});
