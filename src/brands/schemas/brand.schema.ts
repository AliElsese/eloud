import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type BrandDocument = HydratedDocument<Brand>;

@Schema({ timestamps: true })
export class Brand {
  @Prop({ required: true, unique: true, trim: true })
  name: string;

  @Prop({ required: true })
  img: string;
}

export const BrandSchema = SchemaFactory.createForClass(Brand);
