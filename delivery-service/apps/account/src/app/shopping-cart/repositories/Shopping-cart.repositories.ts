import { IShoppingCart } from '@delivery-service/interfaces';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction, UniqueConstraintError } from 'sequelize';
import { Food } from '../../food/models/food.model';
import { ShoppingCart } from '../model/shopping-cart.model';

// nestjs-rmq carries the numeric code in its error headers.
class CartError extends Error {
  constructor(readonly code: 400 | 404 | 409, message: string) {
    super(message);
  }
}

function requireInteger(value: number, minimum = 1) {
  if (!Number.isInteger(value) || value < minimum || value > 2_147_483_647)
    throw new CartError(400, 'Invalid cart item');
}

@Injectable()
export class ShoppingCartRepository {
  constructor(
    @InjectModel(ShoppingCart)
    private readonly shoppingCartModel: typeof ShoppingCart,
    @InjectModel(Food)
    private readonly foodModel: typeof Food
  ) {}

  private requireOwner(userId: number) {
    if (!Number.isSafeInteger(userId) || userId < 1 || userId > 2_147_483_647)
      throw new CartError(400, 'Authenticated cart owner required');
  }

  private async getAvailableProduct(productId: number, count: number) {
    const product = await this.foodModel.findByPk(productId);
    if (!product) throw new CartError(404, 'Product not found');
    if (
      !Number.isFinite(product.count) ||
      !Number.isFinite(product.in_stock) ||
      count > product.count ||
      count > product.in_stock
    )
      throw new CartError(409, 'Insufficient stock');
    return product;
  }

  async createShoppingCart({
    userId,
    productId,
    count,
  }: {
    userId: number;
    productId: number;
    count: number;
  }) {
    this.requireOwner(userId);
    requireInteger(productId);
    requireInteger(count);
    const product = await this.getAvailableProduct(productId, count);
    try {
      return await this.shoppingCartModel.create({
        userId,
        productId,
        count,
        totalPrice: count * product.price,
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError)
        throw new CartError(409, 'Duplicate cart item');
      throw error;
    }
  }

  async updateShoppingCart(
    { id, count }: Pick<IShoppingCart, 'id' | 'count'>,
    userId: number
  ) {
    this.requireOwner(userId);
    requireInteger(id);
    requireInteger(count, 0);
    const item = await this.shoppingCartModel.findOne({
      where: { id, userId },
    });
    if (!item) throw new CartError(404, 'Cart item not found');
    if (count === 0) {
      await item.destroy();
      return;
    }
    const product = await this.getAvailableProduct(item.productId, count);
    return item.update({ count, totalPrice: count * product.price });
  }

  async findShoppingCart(id: number) {
    return this.shoppingCartModel.findOne({ where: { id } });
  }
  async getShoppingCardByUserId(userId: number) {
    this.requireOwner(userId);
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
    requireInteger(id);
    const removed = await this.shoppingCartModel.destroy({
      where: { id, userId },
    });
    if (!removed) throw new CartError(404, 'Cart item not found');
  }
}
