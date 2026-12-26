import {
  AccountGetAdminsAll,
  AccountGetAll,
  AccountUpdate,
  AccountUpdateUser,
  AccountUserInfo,
  AccountUserMe,
  AccountUserOrders,
} from '@delivery-service/contracts';
import { Body, Controller, Query } from '@nestjs/common';
import { RMQRoute, RMQValidate } from 'nestjs-rmq';
import { UserEntity } from '../entities/user.entity';
import { UserRepository } from '../repositories/user.repositories';

@Controller()
export class UserQueries {
  constructor(private readonly userRepository: UserRepository) {}

  @RMQValidate()
  @RMQRoute(AccountUserInfo.topic)
  async userInfo(
    @Body() { id }: AccountUserInfo.Request
  ): Promise<AccountUserInfo.Response> {
    const user = await this.userRepository.findUserById(id);
    const profile = user ? new UserEntity(user).getPublicProfile() : undefined;
    return {
      profile,
    };
  }
  @RMQValidate()
  @RMQRoute(AccountGetAdminsAll.topic)
  async getAdmins(
    @Body() _: AccountGetAdminsAll.Request
  ): Promise<AccountGetAdminsAll.Response> {
    const data = await this.userRepository.findAdmins();
    const ids = data.map((user) => user.id);
    console.log('admin', ids);
    return {
      ids,
    };
  }
  @RMQValidate()
  @RMQRoute(AccountGetAll.topic)
  async users({
    sort,
    filter,
    page,
    pageSize,
  }: AccountGetAll.Request): Promise<AccountGetAll.Response> {
    const { users, allCount } = await this.userRepository.getAllUsers({
      sort,
      filter,
      page,
      pageSize,
    });
    return {
      users,
      allCount,
    };
  }
  @RMQValidate()
  @RMQRoute(AccountUserOrders.topic)
  async userShoppingCart(
    @Body() { id }: AccountUserOrders.Request
  ): Promise<AccountUserOrders.Response> {
    const user = await this.userRepository.findUserById(id);
    return {
      purchased: user.shoppingCart,
    };
  }
  @RMQValidate()
  @RMQRoute(AccountUpdate.topic)
  async updateMe(
    @Body() { user }: AccountUpdate.Request
  ): Promise<AccountUpdate.Response> {
    await this.userRepository.updateProfile(user);
    return {
      message: 'Данные обновлены',
    };
  }
  @RMQValidate()
  @RMQRoute(AccountUpdateUser.topic)
  async updateUser(
    @Body() { user }: AccountUpdateUser.Request
  ): Promise<AccountUpdateUser.Response> {
    await this.userRepository.updateBuyerStatus(user.id, user.status);
    return {
      message: 'Данные обновлены',
    };
  }
  @RMQValidate()
  @RMQRoute(AccountUserMe.topic)
  async me(
    @Query() { id }: AccountUserMe.Request
  ): Promise<AccountUserMe.Response> {
    const user = await this.userRepository.me(id);
    if (user.status === 'banned') {
      throw new Error('К сожалению, вы забанены');
    }
    return {
      profile: user,
    };
  }
}
