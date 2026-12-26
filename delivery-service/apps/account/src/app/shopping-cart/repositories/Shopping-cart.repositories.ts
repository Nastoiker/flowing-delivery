import { IShoppingCart } from '@delivery-service/interfaces';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Food } from '../../food/models/food.model';
import { ShoppingCart } from '../model/shopping-cart.model';

@Injectable()
export class ShoppingCartRepository {
  constructor(
    @InjectModel(ShoppingCart)
    private readonly shoppingCartModel: typeof ShoppingCart,
    @InjectModel(Food)
    private readonly foodModel: typeof Food
  ) {}

  private requireOwner(userId: number) {
    if (!Number.isSafeInteger(userId) || userId < 1) throw new Error('Authenticated cart owner required');
  }
  async createShoppingCart({ userId, productId, count }: { userId: number; productId: number; count: number }) {
    this.requireOwner(userId);
    if (!Number.isSafeInteger(productId) || productId < 1 || !Number.isSafeInteger(count) || count < 1) throw new Error('Invalid cart item');
    const product = await this.foodModel.findByPk(productId);
    if (!product || count > product.count || count > product.in_stock) throw new Error('Insufficient stock');
    return this.shoppingCartModel.create({ userId, productId, count, totalPrice: count * product.price });
  }

  async updateShoppingCart({ id, count }: IShoppingCart, userId: number) {
    this.requireOwner(userId);
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(count) || count < 0) throw new Error('Invalid cart item');
    const item = await this.shoppingCartModel.findOne({ where: { id, userId } });
    if (!item) throw new Error('Cart item not found');
    if (count === 0) { await item.destroy(); return; }
    const product = await this.foodModel.findByPk(item.productId);
    if (!product || count > product.count || count > product.in_stock) throw new Error('Insufficient stock');
    return item.update({ count, totalPrice: count * product.price });
  }

  async findShoppingCart(id: number) {
    return this.shoppingCartModel.findOne({ where: { id } });
  }
  async getShoppingCardByUserId(userId: number) {
    return this.shoppingCartModel.findAll({
      where: { userId },
      include: [{ model: Food }],
    });
  }
  async getForCheckout(userId: number, transaction: Transaction) {
    // Отдельный запрос без include: блокируем именно позиции корзины,
    // а строки товаров затем захватываем в едином порядке productId.
    return this.shoppingCartModel.findAll({
      where: { userId },
      order: [['id', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  async removeCheckedOut(
    userId: number,
    ids: number[],
    transaction: Transaction
  ) {
    const removed = await this.shoppingCartModel.destroy({
      where: { userId, id: { [Op.in]: ids } },
      transaction,
    });
    if (removed !== ids.length) {
      throw new Error('Состав корзины изменился во время оформления');
    }
  }
  async clearedShoppingCart(userId: number) {
    return this.shoppingCartModel.destroy({
      where: { userId },
    });
  }
  async findShoppingCartById(id: number) {
    return this.shoppingCartModel.findByPk(id);
  }
  async deleteShoppingCart(id: number, userId: number) {
    this.requireOwner(userId);
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid cart item');
    const removed = await this.shoppingCartModel.destroy({ where: { id, userId } });
    if (!removed) throw new Error('Cart item not found');
  }
}
