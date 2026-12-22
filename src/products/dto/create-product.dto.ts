import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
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

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  img?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(64)
  code: string;

  @IsMongoId({ message: 'brand must be a valid MongoDB ObjectId' })
  brand: string;

  @IsEnum(ProductType, {
    message: `type must be one of: ${Object.values(ProductType).join(', ')}`,
  })
  type: ProductType;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  priceOut: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  priceIn: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => toBoolean(value))
  @IsBoolean()
  isPublished?: boolean;
}
