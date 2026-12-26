import {
  AccountShoppingCart,
  ShoppingCardCreate,
  ShoppingCardRemove,
  ShoppingCardUpdate,
} from '@delivery-service/contracts';
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  ServiceUnavailableException,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { RMQError, RMQService } from 'nestjs-rmq';
import {
  CreateShoppingCartDto,
  UpdateShoppingCartDto,
  MAX_CART_INTEGER,
} from '../dtos/shopping-cart/ShoppingCart.dto';
import { JWTAuthGuard } from '../guards/jwt.guard';
import { UserId } from '../guards/user.decorator';

@Controller('shopping-cart')
@UseGuards(JWTAuthGuard)
@UsePipes(new ValidationPipe({ whitelist: true }))
export class ShoppingCartController {
  constructor(private readonly rmqService: RMQService) {}

  @Get('/my')
  info(@UserId() userId: number) {
    return this.send<AccountShoppingCart.Request, AccountShoppingCart.Response>(
      AccountShoppingCart.topic,
      { userId }
    );
  }

  @Post()
  createShoppingCart(
    @UserId() userId: number,
    @Body() { productId, count }: CreateShoppingCartDto
  ) {
    return this.send<ShoppingCardCreate.Request, ShoppingCardCreate.Response>(
      ShoppingCardCreate.topic,
      { userId, productId, count, totalPrice: 0 }
    );
  }

  @Delete(':id')
  async deleteShoppingCart(
    @UserId() userId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    if (id < 1 || id > MAX_CART_INTEGER)
      throw new BadRequestException('Invalid cart item');
    return this.send<ShoppingCardRemove.Request, ShoppingCardRemove.Response>(
      ShoppingCardRemove.topic,
      { id, userId }
    );
  }

  @Put()
  updateShoppingCart(
    @UserId() userId: number,
    @Body() { id, count }: UpdateShoppingCartDto
  ) {
    return this.send<ShoppingCardUpdate.Request, ShoppingCardUpdate.Response>(
      ShoppingCardUpdate.topic,
      { userId, shoppingCart: { id, count } }
    );
  }

  private async send<Request, Response>(
    topic: string,
    request: Request
  ): Promise<Response> {
    try {
      return await this.rmqService.send<Request, Response>(topic, request);
    } catch (error) {
      if (error instanceof RMQError) {
        switch (error.code) {
          case 400:
            throw new BadRequestException('Invalid cart item');
          case 404:
            throw new NotFoundException('Cart item not found');
          case 409:
            throw new ConflictException('Cart or stock conflict');
        }
      }
      throw new ServiceUnavailableException('Cart service unavailable');
    }
  }
}
