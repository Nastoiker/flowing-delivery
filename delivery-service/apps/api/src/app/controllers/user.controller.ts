import {
  AccountGetAll,
  AccountUpdate,
  AccountUpdateUser,
  AccountUserInfo,
  AccountUserMe,
} from '@delivery-service/contracts';
import {
  AccountGuard,
  CurrentAccount,
  SellerGuard,
} from '../guards/account.guard';
import {
  Body,
  Controller,
  Get,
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
  IsIn,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { RMQService } from 'nestjs-rmq';
import { JWTAuthGuard } from '../guards/jwt.guard';
import { UserId } from '../guards/user.decorator';

class EditProfileDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  surname?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  username?: string;
}

class BuyerStatusDto {
  @IsIn(['new', 'banned'])
  status: string;
}

const validateBody = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
});

@Controller('user')
@UseGuards(JWTAuthGuard, AccountGuard)
export class UserController {
  constructor(private readonly rmqService: RMQService) {}

  @Post('info')
  info(@CurrentAccount() profile: AccountUserInfo.Response['profile']) {
    return { profile };
  }
  @Put()
  async updateMe(
    @UserId() userId: number,
    @Body(validateBody) updateDto: EditProfileDto
  ) {
    try {
      return await this.rmqService.send<
        AccountUpdate.Request,
        AccountUpdate.Response
      >(
        AccountUpdate.topic,
        { user: { ...updateDto, id: userId } },
        { headers: { requestId: 'adad' } }
      );
    } catch (e) {
      if (e instanceof Error) {
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @UseGuards(SellerGuard)
  @Put(':id')
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body(validateBody) updateDto: BuyerStatusDto
  ) {
    try {
      return await this.rmqService.send<
        AccountUpdateUser.Request,
        AccountUpdateUser.Response
      >(
        AccountUpdateUser.topic,
        { user: { id, status: updateDto.status } },
        { headers: { requestId: 'adad' } }
      );
    } catch (e) {
      if (e instanceof Error) {
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @Get('me')
  async me(@UserId() userId: number) {
    try {
      return await this.rmqService.send<
        AccountUserMe.Request,
        AccountUserMe.Response
      >(
        AccountUserMe.topic,
        { id: userId },
        { headers: { requestId: 'adad' } }
      );
    } catch (e) {
      if (e instanceof Error) {
        console.log(e);
        throw new UnauthorizedException(e.message);
      }
    }
  }
  @UseGuards(SellerGuard)
  @Get()
  async users(@Query() query) {
    try {
      const {
        sort: { field = 'createdAt', direction = 'desc' } = {},
        filter = {},
        page = 1,
        pageSize = 10,
      } = query;
      return await this.rmqService.send<
        AccountGetAll.Request,
        AccountGetAll.Response
      >(
        AccountGetAll.topic,
        { sort: { field, direction }, filter, page, pageSize },
        { headers: { requestId: 'adad' } }
      );
    } catch (e) {
      if (e instanceof Error) {
        console.log(e);
        throw new UnauthorizedException(e.message);
      }
    }
  }
}
