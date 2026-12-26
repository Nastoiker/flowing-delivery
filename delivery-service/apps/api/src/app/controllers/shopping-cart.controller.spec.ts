import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { RMQError, RMQService } from 'nestjs-rmq';
import { ShoppingCartController } from './shopping-cart.controller';

describe('Cart API over HTTP', () => {
  let app: INestApplication;
  let base: string;
  const jwt = new JwtService({ secret: 'test-only' });
  const send = jest.fn().mockResolvedValue({});

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ShoppingCartController],
      providers: [
        { provide: RMQService, useValue: { send } },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    base = (await app.getUrl()) + '/shopping-cart';
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => send.mockClear());

  function request(method: string, path = '', body?: object) {
    return fetch(base + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + jwt.sign({ id: 1 }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  }

  it('keeps authentication failures distinct from unavailable services', async () => {
    expect((await fetch(base + '/my')).status).toBe(401);
    expect(send).not.toHaveBeenCalled();
    send.mockRejectedValueOnce(new Error('private database details'));
    const res = await request('GET', '/my');
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain('private');
  });

  it.each([
    ['POST', '', { productId: 3, count: 0 }],
    ['POST', '', { productId: 3, count: 1.5 }],
    ['POST', '', { productId: 3, count: '1' }],
    ['POST', '', { productId: 0, count: 1 }],
    ['PUT', '', { id: 8, count: -1 }],
    ['PUT', '', { id: 8 }],
    ['PUT', '', { id: 2147483648, count: 1 }],
    ['DELETE', '/0', undefined],
    ['DELETE', '/1.2', undefined],
    ['DELETE', '/2147483648', undefined],
  ] as [string, string, object | undefined][])(
    'rejects invalid %s%s %j before publishing',
    async (method, path, body) => {
      expect((await request(method, path, body)).status).toBe(400);
      expect(send).not.toHaveBeenCalled();
    }
  );

  it('ignores injected owner and price on create', async () => {
    const res = await request('POST', '', {
      userId: 2,
      productId: 3,
      count: 1,
      id: 9,
      totalPrice: 1,
    });
    expect(res.status).toBe(201);
    expect(send.mock.calls[0][1]).toEqual({
      userId: 1,
      productId: 3,
      count: 1,
      totalPrice: 0,
    });
  });
  it.each([0, 2])(
    'carries owner separately for count %i and delete',
    async (count) => {
      expect(
        (await request('PUT', '', { id: 8, count, userId: 9, productId: 5 }))
          .status
      ).toBe(200);
      expect(send.mock.calls[0][1]).toEqual({
        userId: 1,
        shoppingCart: { id: 8, count },
      });
      expect((await request('DELETE', '/8')).status).toBe(200);
      expect(send.mock.calls[1][1]).toEqual({ userId: 1, id: 8 });
    }
  );
  it.each([
    [400, 400],
    [404, 404],
    [409, 409],
    [500, 503],
  ])(
    'maps RMQ code %i to HTTP %i without exposing upstream details',
    async (code, status) => {
      send.mockRejectedValueOnce(
        new RMQError('private database details', undefined, code)
      );
      const res = await request('PUT', '', { id: 8, count: 1 });
      expect(res.status).toBe(status);
      expect(await res.text()).not.toContain('private');
    }
  );
});
