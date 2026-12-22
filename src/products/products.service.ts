import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, type Model, Types } from 'mongoose';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface.js';
import { BrandsService } from '../brands/brands.service.js';
import { removeUploadedFile } from '../common/multer/file-cleanup.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { QueryProductDto } from './dto/query-product.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';
import { Product, type ProductDocument } from './schemas/product.schema.js';

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    private readonly brandsService: BrandsService,
  ) {}

  async create(
    createProductDto: CreateProductDto,
    currentUser: JwtPayload,
    imgFile?: Express.Multer.File,
  ) {
    const uploadedPath = imgFile
      ? `/uploads/products/${imgFile.filename}`
      : undefined;

    try {
      const img = uploadedPath ?? createProductDto.img?.trim();
      if (!img) {
        throw new BadRequestException('Product image (img) is required');
      }

      await this.brandsService.findOne(createProductDto.brand);

      const trimmedCode = createProductDto.code.trim();
      const existingCode = await this.productModel
        .findOne({ code: trimmedCode })
        .lean()
        .exec();

      if (existingCode) {
        throw new ConflictException('A product with this code already exists');
      }

      const isPublished =
        currentUser.role === UserRole.ADMIN
          ? (createProductDto.isPublished ?? true)
          : false;

      const createdProduct = await this.productModel.create({
        name: createProductDto.name.trim(),
        img,
        code: trimmedCode,
        brand: new Types.ObjectId(createProductDto.brand),
        type: createProductDto.type,
        priceOut: createProductDto.priceOut,
        priceIn: createProductDto.priceIn,
        isPublished,
      });

      return await this.productModel
        .findById(createdProduct._id)
        .populate('brand', 'name img')
        .lean()
        .exec();
    } catch (error) {
      if (uploadedPath) {
        await removeUploadedFile(uploadedPath);
      }
      throw error;
    }
  }

  async findAll(query?: QueryProductDto) {
    const filter: Record<string, unknown> = {};

    if (query?.brand) {
      filter.brand = new Types.ObjectId(query.brand);
    }

    if (query?.type) {
      filter.type = query.type;
    }

    if (query?.isPublished !== undefined) {
      filter.isPublished = query.isPublished;
    }

    const trimmedSearch = query?.search?.trim();
    if (trimmedSearch) {
      const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { code: regex }];
    }

    return this.productModel
      .find(filter)
      .populate('brand', 'name img')
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }

  async findOne(id: string) {
    this.ensureValidId(id);

    const product = await this.productModel
      .findById(id)
      .populate('brand', 'name img')
      .lean()
      .exec();

    if (!product) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }

    return product;
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
    currentUser: JwtPayload,
    imgFile?: Express.Multer.File,
  ) {
    const uploadedPath = imgFile
      ? `/uploads/products/${imgFile.filename}`
      : undefined;

    try {
      this.ensureValidId(id);

      if (
        currentUser.role !== UserRole.ADMIN &&
        updateProductDto.isPublished !== undefined
      ) {
        throw new ForbiddenException(
          'Only admins can change product publish status (isPublished)',
        );
      }

      const existingProduct = await this.productModel
        .findById(id)
        .lean()
        .exec();

      if (!existingProduct) {
        throw new NotFoundException(`Product with ID "${id}" not found`);
      }

      if (updateProductDto.brand) {
        await this.brandsService.findOne(updateProductDto.brand);
      }

      const trimmedCode = updateProductDto.code?.trim();
      if (trimmedCode && trimmedCode !== existingProduct.code) {
        const codeOwner = await this.productModel
          .findOne({ code: trimmedCode })
          .lean()
          .exec();
        if (codeOwner) {
          throw new ConflictException(
            'A product with this code already exists',
          );
        }
      }

      const updatePayload: Partial<Product> = {};

      if (updateProductDto.name !== undefined) {
        updatePayload.name = updateProductDto.name.trim();
      }
      if (trimmedCode) {
        updatePayload.code = trimmedCode;
      }
      if (updateProductDto.brand !== undefined) {
        updatePayload.brand = new Types.ObjectId(updateProductDto.brand);
      }
      if (updateProductDto.type !== undefined) {
        updatePayload.type = updateProductDto.type;
      }
      if (updateProductDto.priceOut !== undefined) {
        updatePayload.priceOut = updateProductDto.priceOut;
      }
      if (updateProductDto.priceIn !== undefined) {
        updatePayload.priceIn = updateProductDto.priceIn;
      }
      if (updateProductDto.isPublished !== undefined) {
        updatePayload.isPublished = updateProductDto.isPublished;
      }

      if (uploadedPath) {
        updatePayload.img = uploadedPath;
      } else if (updateProductDto.img?.trim()) {
        updatePayload.img = updateProductDto.img.trim();
      }

      const updatedProduct = await this.productModel
        .findByIdAndUpdate(id, updatePayload, {
          new: true,
          runValidators: true,
        })
        .populate('brand', 'name img')
        .lean()
        .exec();

      if (uploadedPath && existingProduct.img) {
        await removeUploadedFile(existingProduct.img);
      }

      return updatedProduct;
    } catch (error) {
      if (uploadedPath) {
        await removeUploadedFile(uploadedPath);
      }
      throw error;
    }
  }

  async remove(id: string) {
    this.ensureValidId(id);

    const deletedProduct = await this.productModel
      .findByIdAndDelete(id)
      .lean()
      .exec();

    if (!deletedProduct) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }

    if (deletedProduct.img) {
      await removeUploadedFile(deletedProduct.img);
    }

    return { message: 'Product deleted successfully' };
  }

  private ensureValidId(id: string) {
    if (!isValidObjectId(id)) {
      throw new BadRequestException(`Invalid product ID: "${id}"`);
    }
  }
}
