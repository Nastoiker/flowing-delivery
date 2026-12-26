import {
  AccountGetAdminsAll,
  AccountUserInfo,
  OrderCreate,
  OrderDelete,
  OrderFindById,
  OrderGetAll,
  OrderGetPendingByUserId,
  OrderGetPurchsedByUserId,
  OrderUpdate,
} from '@delivery-service/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  NotFoundException,
  ParseIntPipe,
  ValidationPipe,
  Param,
  Post,
  Put,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  AccountGuard,
  CurrentAccount,
  SellerGuard,
} from '../guards/account.guard';
import { UserRole } from '@delivery-service/interfaces';
import { RMQService } from 'nestjs-rmq';
import { CreateOrderDto } from '../dtos/order/OrderCreateDto';
import { UpdateOrderDto } from '../dtos/order/OrderUpdateDto';
import { JWTAuthGuard } from '../guards/jwt.guard';
import { UserId } from '../guards/user.decorator';
import { SocketGateway } from '../socket.gateway';
const statusTranslations: { [key: string]: string } = {
  created: 'Создано',
  confirmed: 'Подтверждено',
  delivery: 'Доставляется',
  received: 'Получено',
};
@Controller('order')
@UseGuards(JWTAuthGuard, AccountGuard)
export class OrderController {
  constructor(
    private readonly rmqService: RMQService,
    private readonly socketGateway: SocketGateway
  ) {}

  @UseGuards(SellerGuard)
  @Get()
  async getOrders(@Query() query) {
    try {
      const {
        sort: { field = 'createdAt', direction = 'desc' } = {},
        filter = {},
        page = 1,
        pageSize = 10,
      } = query || {};
      return await this.rmqService.send<
        OrderGetAll.Request,
        OrderGetAll.Response
      >(
        OrderGetAll.topic,
        { sort: { field, direction }, filter, page, pageSize },
        { headers: { requestId: 'adad' } }
      );
    } catch (e) {
      if (e instanceof Error) {
        console.log('getOrders');
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @Get('/my-purchased')
  async getPurchasedOrders(@UserId() userId) {
    try {
      return await this.rmqService.send<
        OrderGetPurchsedByUserId.Request,
        OrderGetPurchsedByUserId.Response
      >(
        OrderGetPurchsedByUserId.topic,
        { userId },
        { headers: { requestId: 'adad' } }
      );
    } catch (e) {
      if (e instanceof Error) {
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @Get('/my')
  async getPendingMyOrders(@UserId() userId: number) {
    try {
      return await this.rmqService.send<
        OrderGetPendingByUserId.Request,
        OrderGetPendingByUserId.Response
      >(
        OrderGetPendingByUserId.topic,
        { userId },
        { headers: { requestId: 'adad' } }
      );
    } catch (e) {
      if (e instanceof Error) {
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @UseGuards(SellerGuard)
  @Delete(':id')
  async removeOrder(@Param('id', ParseIntPipe) id: number) {
    try {
      return await this.rmqService.send<
        OrderDelete.Request,
        OrderDelete.Response
      >(OrderDelete.topic, { id }, { headers: { requestId: 'adad' } });
    } catch (e) {
      if (e instanceof Error) {
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @UseGuards(SellerGuard)
  @Put()
  async update(
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
    orderUpdateDto: UpdateOrderDto
  ) {
    try {
      const orderUpdated = await this.rmqService.send<
        OrderUpdate.Request,
        OrderUpdate.Response
      >(OrderUpdate.topic, orderUpdateDto, {
        headers: { requestId: 'adad' },
      });
      if (orderUpdateDto.status) {
        try {
          this.socketGateway.sendNewNotification({
            type: 'update-order',
            message: `Изменился статус заявки ${orderUpdateDto.id},\nстатус: ${
              statusTranslations[orderUpdateDto.status]
            }`,
            priority: '1',
            userId: orderUpdated.userId,
          });
        } catch {
          Logger.warn(
            'Статус заказа изменён, но уведомление не доставлено',
            OrderController.name
          );
        }
      }

      return orderUpdateDto;
    } catch (e) {
      if (e instanceof Error) {
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @Get(':id')
  async getOrderById(
    @Param('id', ParseIntPipe) id: number,
    @CurrentAccount() account: AccountUserInfo.Response['profile']
  ) {
    const seller = account.roles === UserRole.seller;
    const response = await this.rmqService.send<
      OrderFindById.Request,
      OrderFindById.Response
    >(OrderFindById.topic, seller ? { id } : { id, ownerId: account.id });
    if (!response?.order || (!seller && response.order.userId !== account.id))
      throw new NotFoundException('Order not found');
    return response;
  }

  @Post()
  async create(@UserId() userId: number, @Body() orderDto: CreateOrderDto) {
    try {
      const newOrder = await this.rmqService.send<
        OrderCreate.Request,
        OrderCreate.Response
      >(
        OrderCreate.topic,
        // Идентификатор из авторизации имеет приоритет над полем из body.
        { ...orderDto, userId },
        {
          headers: { requestId: 'adad' },
        }
      );
      // Заказ уже зафиксирован в account. Сбой уведомления нельзя выдавать
      // клиенту как неуспешное оформление. Это временная доставка без гарантии;
      // outbox нужен следующим этапом для восстановления после падения процесса.
      try {
        const adminIds = await this.rmqService.send<
          AccountGetAdminsAll.Request,
          AccountGetAdminsAll.Response
        >(
          AccountGetAdminsAll.topic,
          {},
          {
            headers: { requestId: 'adad' },
          }
        );
        this.socketGateway.sendNewNotifications({
          type: 'new-order',
          message: `Новая заявка ${newOrder.order.id}`,
          priority: '1',
          userIds: [...new Set([...adminIds.ids, userId])],
        });
      } catch {
        Logger.warn(
          'Заказ создан, но уведомление не доставлено',
          OrderController.name
        );
      }
      return newOrder;
    } catch (e) {
      if (e instanceof Error) {
        throw new UnauthorizedException(e.message);
      }
    }
  }
}
