import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Category } from '../database/schemas';
@Injectable()
export class CategoriesService {
  constructor(@InjectModel(Category.name) private readonly categories: Model<Category>) {}
  list() { return this.categories.find({ active: true }).sort({ name: 1 }).lean(); }
  async create(name: string, parentId?: string) {
    const parent = parentId ? new Types.ObjectId(parentId) : null;
    if (parent && !(await this.categories.exists({ _id: parent, active: true }))) throw new BadRequestException('Родительская категория не найдена');
    return this.categories.create({ name: name.trim(), parent_id: parent, active: true });
  }
}
