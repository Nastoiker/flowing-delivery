import { UniqueConstraintError } from 'sequelize';
import { IRmqErrorHeaders, RMQErrorHandler } from 'nestjs-rmq';
import { RmqErrorService } from 'nestjs-rmq/dist/rmq-error.service';
import { ShoppingCartRepository } from './Shopping-cart.repositories';

describe('Cart ownership boundary', () => {
  const item = {
    id: 8,
    userId: 2,
    productId: 3,
    update: jest.fn(),
    destroy: jest.fn(),
  };
  const model = {
    findOne: jest.fn(),
    destroy: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn(),
  };
  const food = { findByPk: jest.fn() };
  let repository: ShoppingCartRepository;
  beforeEach(() => {
    jest.resetAllMocks();
    model.findOne.mockImplementation(async ({ where }) =>
      where.userId === item.userId ? item : null
    );
    food.findByPk.mockResolvedValue({ price: 100, count: 10, in_stock: 10 });
    repository = new ShoppingCartRepository(model as any, food as any);
  });
  it('rejects another buyer update and zero-count deletion without touching the item', async () => {
    for (const count of [2, 0])
      await expect(
        repository.updateShoppingCart({ id: 8, count, userId: 2 } as any, 1)
      ).rejects.toThrow('not found');
    expect(item.update).not.toHaveBeenCalled();
    expect(item.destroy).not.toHaveBeenCalled();
  });
  it('cannot transfer ownership or product and recalculates price', async () => {
    await repository.updateShoppingCart(
      { id: 8, count: 2, userId: 1, productId: 9, totalPrice: 1 } as any,
      2
    );
    expect(item.update).toHaveBeenCalledWith({ count: 2, totalPrice: 200 });
  });
  it('delete scopes the mutation to authenticated owner', async () => {
    model.destroy.mockResolvedValue(0);
    await expect(repository.deleteShoppingCart(8, 1)).rejects.toThrow(
      'not found'
    );
    expect(model.destroy).toHaveBeenCalledWith({ where: { id: 8, userId: 1 } });
  });
  it('fails closed without an authenticated owner', async () => {
    await expect(
      repository.updateShoppingCart({ id: 8, count: 2 } as any, undefined)
    ).rejects.toThrow('owner');
    await expect(repository.deleteShoppingCart(8, undefined)).rejects.toThrow(
      'owner'
    );
    expect(model.findOne).not.toHaveBeenCalled();
    expect(model.destroy).not.toHaveBeenCalled();
  });
  it('creates only allowed fields with authoritative price', async () => {
    await repository.createShoppingCart({
      userId: 2,
      productId: 3,
      count: 2,
      id: 8,
      totalPrice: 1,
    } as any);
    expect(model.create).toHaveBeenCalledWith({
      userId: 2,
      productId: 3,
      count: 2,
      totalPrice: 200,
    });
  });
  it('checkout reads and removes only buyer rows', async () => {
    const transaction = { LOCK: { UPDATE: 'UPDATE' } } as any;
    await repository.getForCheckout(2, transaction);
    expect(model.findAll.mock.calls[0][0].where).toEqual({ userId: 2 });
    model.destroy.mockResolvedValue(1);
    await repository.removeCheckedOut(2, [8], transaction);
    expect(model.destroy.mock.calls[0][0].where.userId).toBe(2);
  });
  it.each([-1, 0, 0.1, 2147483648])(
    'rejects invalid create count %s before reading stock',
    async (count) => {
      await expect(
        repository.createShoppingCart({ userId: 2, productId: 3, count })
      ).rejects.toMatchObject({ code: 400 });
      expect(food.findByPk).not.toHaveBeenCalled();
    }
  );

  it('removes own item at zero even when product is no longer available', async () => {
    await repository.updateShoppingCart({ id: 8, count: 0 }, 2);
    expect(item.destroy).toHaveBeenCalledTimes(1);
    expect(food.findByPk).not.toHaveBeenCalled();
  });

  it.each([
    [{ count: 1, in_stock: 10 }, 409],
    [{ count: 10, in_stock: 1 }, 409],
    [{ count: 10, in_stock: null }, 409],
    [null, 404],
  ] as [object | null, number][])(
    'rejects unavailable product %j on both mutations with code %i',
    async (product, code) => {
      food.findByPk.mockResolvedValue(product);
      await expect(
        repository.createShoppingCart({ userId: 2, productId: 3, count: 2 })
      ).rejects.toMatchObject({ code });
      await expect(
        repository.updateShoppingCart({ id: 8, count: 2 }, 2)
      ).rejects.toMatchObject({ code });
      expect(item.update).not.toHaveBeenCalled();
      expect(model.create).not.toHaveBeenCalled();
    }
  );

  it('maps a duplicate to conflict without hiding unexpected errors', async () => {
    model.create
      .mockRejectedValueOnce(new UniqueConstraintError({}))
      .mockRejectedValueOnce(new Error('unexpected'));
    const create = () =>
      repository.createShoppingCart({ userId: 2, productId: 3, count: 1 });
    await expect(create()).rejects.toMatchObject({ code: 409 });
    await expect(create()).rejects.toThrow('unexpected');
  });

  it('preserves the same missing-item status through RMQ headers for a foreign item', async () => {
    const rmq = new RmqErrorService({
      connections: [],
      exchangeName: 'test',
      serviceName: 'account',
    });
    const error = await repository
      .updateShoppingCart({ id: 8, count: 1 }, 1)
      .catch((error) => error);
    const headers = rmq.buildError(error) as IRmqErrorHeaders;
    expect(RMQErrorHandler.handle(headers)).toMatchObject({
      code: 404,
      message: 'Cart item not found',
    });
  });
});
