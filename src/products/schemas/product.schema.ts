import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';
import { Brand } from '../../brands/schemas/brand.schema.js';
import { ProductType } from '../enums/product-type.enum.js';

export type ProductDocument = HydratedDocument<Product>;

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true })
  img: string;

  @Prop({ required: true, unique: true, trim: true })
  code: string;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Brand.name,
    required: true,
    index: true,
  })
  brand: Types.ObjectId;

  @Prop({
    type: String,
    enum: Object.values(ProductType),
    required: true,
  })
  type: ProductType;

  @Prop({ required: true, min: 0 })
  priceOut: number;

  @Prop({ required: true, min: 0 })
  priceIn: number;

  @Prop({ type: Boolean, default: true })
  isPublished: boolean;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
