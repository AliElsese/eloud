import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, type Model } from 'mongoose';
import { removeUploadedFile } from '../common/multer/file-cleanup.js';
import type { CreateBrandDto } from './dto/create-brand.dto.js';
import type { UpdateBrandDto } from './dto/update-brand.dto.js';
import { Brand, type BrandDocument } from './schemas/brand.schema.js';

@Injectable()
export class BrandsService {
  constructor(
    @InjectModel(Brand.name) private readonly brandModel: Model<BrandDocument>,
  ) {}

  async create(createBrandDto: CreateBrandDto, imgFile?: Express.Multer.File) {
    const uploadedPath = imgFile
      ? `/uploads/brands/${imgFile.filename}`
      : undefined;

    try {
      const img = uploadedPath ?? createBrandDto.img?.trim();
      if (!img) {
        throw new BadRequestException('Brand image (img) is required');
      }

      const existing = await this.brandModel
        .findOne({ name: createBrandDto.name.trim() })
        .lean()
        .exec();

      if (existing) {
        throw new ConflictException('A brand with this name already exists');
      }

      return await this.brandModel.create({
        name: createBrandDto.name.trim(),
        img,
      });
    } catch (error) {
      if (uploadedPath) {
        await removeUploadedFile(uploadedPath);
      }
      throw error;
    }
  }

  async findAll() {
    return this.brandModel.find().sort({ createdAt: -1 }).lean().exec();
  }

  async findOne(id: string) {
    this.ensureValidId(id);

    const brand = await this.brandModel.findById(id).lean().exec();
    if (!brand) {
      throw new NotFoundException(`Brand with ID "${id}" not found`);
    }
    return brand;
  }

  async update(
    id: string,
    updateBrandDto: UpdateBrandDto,
    imgFile?: Express.Multer.File,
  ) {
    const uploadedPath = imgFile
      ? `/uploads/brands/${imgFile.filename}`
      : undefined;

    try {
      this.ensureValidId(id);

      const existingBrand = await this.brandModel.findById(id).lean().exec();
      if (!existingBrand) {
        throw new NotFoundException(`Brand with ID "${id}" not found`);
      }

      const trimmedName = updateBrandDto.name?.trim();
      if (trimmedName && trimmedName !== existingBrand.name) {
        const nameOwner = await this.brandModel
          .findOne({ name: trimmedName })
          .lean()
          .exec();
        if (nameOwner) {
          throw new ConflictException('A brand with this name already exists');
        }
      }

      const updatePayload: Partial<Brand> = {};
      if (trimmedName) {
        updatePayload.name = trimmedName;
      }
      if (uploadedPath) {
        updatePayload.img = uploadedPath;
      } else if (updateBrandDto.img?.trim()) {
        updatePayload.img = updateBrandDto.img.trim();
      }

      const updatedBrand = await this.brandModel
        .findByIdAndUpdate(id, updatePayload, {
          new: true,
          runValidators: true,
        })
        .lean()
        .exec();

      if (uploadedPath && existingBrand.img) {
        await removeUploadedFile(existingBrand.img);
      }

      return updatedBrand;
    } catch (error) {
      if (uploadedPath) {
        await removeUploadedFile(uploadedPath);
      }
      throw error;
    }
  }

  async remove(id: string) {
    this.ensureValidId(id);

    const deletedBrand = await this.brandModel
      .findByIdAndDelete(id)
      .lean()
      .exec();

    if (!deletedBrand) {
      throw new NotFoundException(`Brand with ID "${id}" not found`);
    }

    if (deletedBrand.img) {
      await removeUploadedFile(deletedBrand.img);
    }

    return { message: 'Brand deleted successfully' };
  }

  private ensureValidId(id: string) {
    if (!isValidObjectId(id)) {
      throw new BadRequestException(`Invalid brand ID: "${id}"`);
    }
  }
}
