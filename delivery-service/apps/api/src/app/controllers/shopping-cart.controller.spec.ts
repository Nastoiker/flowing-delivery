import { ShoppingCartController } from './shopping-cart.controller';

describe('Cart API authenticated principal', () => {
  const send = jest.fn().mockResolvedValue({});
  const controller = new ShoppingCartController({ send } as any);
  beforeEach(() => send.mockClear());
  it('ignores injected owner and fields on create', async () => {
    await controller.createShoppingCart(1, { userId: 2, productId: 3, count: 1, id: 9, totalPrice: 1 } as any);
    expect(send.mock.calls[0][1]).toEqual({ userId: 1, productId: 3, count: 1, totalPrice: 0 });
  });
  it('carries owner separately for update and delete', async () => {
    await controller.updateShoppingCart(1, { id: 8, count: 2, userId: 9, productId: 5 } as any);
    expect(send.mock.calls[0][1]).toEqual({ userId: 1, shoppingCart: { id: 8, count: 2 } });
    await controller.deleteShoppingCart(1, 8);
    expect(send.mock.calls[1][1]).toEqual({ userId: 1, id: 8 });
  });
});
