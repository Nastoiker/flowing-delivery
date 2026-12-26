import {
  AccountUpdate,
  AccountUpdateUser,
  AccountUserInfo,
  OrderFindById,
} from '@delivery-service/contracts';
import { UserRole } from '@delivery-service/interfaces';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { RMQService } from 'nestjs-rmq';
import { SocketGateway } from '../socket.gateway';
import { OrderController } from './order.controller';
import { UserController } from './user.controller';

describe('Order and profile authorization over HTTP', () => {
  let app: INestApplication;
  let base: string;
  const jwt = new JwtService({ secret: 'test-only' });
  const send = jest.fn(async (topic: string, { id }) => {
    if (topic === AccountUserInfo.topic) {
      if (id === 5) throw new Error('Offline');
      if (id === 4) return {};
      return {
        profile: {
          id,
          roles: id === 1 || id === 3 ? UserRole.seller : UserRole.buyer,
          status: id === 3 ? 'banned' : 'new',
        },
      };
    }
    // Exercise the HTTP ownership check even if the broker ignores ownerId.
    if (topic === OrderFindById.topic) return { order: { id, userId: 2 } };
    return { userId: 2 };
  });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OrderController, UserController],
      providers: [
        { provide: RMQService, useValue: { send } },
        { provide: JwtService, useValue: jwt },
        {
          provide: SocketGateway,
          useValue: { sendNewNotification: jest.fn() },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });
  beforeEach(() => {
    send.mockClear();
  });
  afterAll(async () => {
    await app?.close();
  });

  async function request(
    id: number,
    path: string,
    method = 'GET',
    body?: object
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(id && {
          Authorization: 'Bearer ' + jwt.sign({ id, roles: UserRole.seller }),
        }),
      },
      body: JSON.stringify(body),
    });
    await response.text();
    return response.status;
  }

  it('scopes buyer reads to their account and hides foreign orders', async () => {
    expect(await request(2, '/order/44')).toBe(200);
    expect(send).toHaveBeenCalledWith(OrderFindById.topic, {
      id: 44,
      ownerId: 2,
    });
    expect(await request(6, '/order/44')).toBe(404);
    expect(await request(1, '/order/44')).toBe(200);
    expect(send).toHaveBeenCalledWith(OrderFindById.topic, { id: 44 });
  });

  it.each([
    ['GET', '/order'],
    ['GET', '/user'],
    ['PUT', '/order'],
    ['DELETE', '/order/44'],
    ['PUT', '/user/6'],
  ])('ignores stale seller claims on %s %s', async (method, path) => {
    expect(await request(2, path, method)).toBe(403);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBe(AccountUserInfo.topic);
  });

  it.each([
    [0, 401],
    [3, 403],
    [4, 403],
    [5, 503],
  ])('denies access for account %i', async (id, status) => {
    expect(await request(id, '/order')).toBe(status);
    expect(send).toHaveBeenCalledTimes(id ? 1 : 0);
  });

  it.each([{ roles: 1 }, { id: 1 }, { password: 'bad' }, { status: 'new' }])(
    'rejects protected profile fields %j',
    async (extra) => {
      expect(await request(2, '/user', 'PUT', { name: 'Test', ...extra })).toBe(
        400
      );
      expect(send).toHaveBeenCalledTimes(1);
    }
  );

  it('supports profile edits and seller actions without allowing role assignment', async () => {
    expect(await request(2, '/user', 'PUT', { name: 'Test' })).toBe(200);
    expect(send).toHaveBeenCalledWith(
      AccountUpdate.topic,
      { user: { id: 2, name: 'Test' } },
      expect.anything()
    );
    expect(
      await request(1, '/user/2', 'PUT', { status: 'banned', roles: 1 })
    ).toBe(400);
    expect(await request(1, '/user/2', 'PUT', { status: 'banned' })).toBe(200);
    expect(send).toHaveBeenCalledWith(
      AccountUpdateUser.topic,
      { user: { id: 2, status: 'banned' } },
      expect.anything()
    );
    expect(
      await request(1, '/order', 'PUT', { id: 44, status: 'confirmed' })
    ).toBe(200);
  });
});
