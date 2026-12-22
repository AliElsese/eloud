import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
} from 'class-validator';
import { ProductType } from '../enums/product-type.enum.js';

function toBoolean(value: unknown): unknown {
  if (value === true || value === 'true') {
    return true;
  }
  if (value === false || value === 'false') {
    return false;
  }
  return value;
}

export class QueryProductDto {
  @IsOptional()
  @IsMongoId({ message: 'brand must be a valid MongoDB ObjectId' })
  brand?: string;

  @IsOptional()
  @IsEnum(ProductType, {
    message: `type must be one of: ${Object.values(ProductType).join(', ')}`,
  })
  type?: ProductType;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => toBoolean(value))
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsString()
  search?: string;
}
