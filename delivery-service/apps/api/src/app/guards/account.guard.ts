import { AccountUserInfo } from '@delivery-service/contracts';
import { UserRole } from '@delivery-service/interfaces';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { RMQService } from 'nestjs-rmq';

type Account = NonNullable<AccountUserInfo.Response['profile']>;

export const CurrentAccount = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Account =>
    ctx.switchToHttp().getRequest().account
);

@Injectable()
export class AccountGuard implements CanActivate {
  constructor(private readonly rmq: RMQService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const request = ctx.switchToHttp().getRequest();
    const id = request.user;
    if (!Number.isSafeInteger(id) || id <= 0) throw new UnauthorizedException();
    let response: AccountUserInfo.Response;
    try {
      response = await this.rmq.send<
        AccountUserInfo.Request,
        AccountUserInfo.Response
      >(AccountUserInfo.topic, { id }, { timeout: 3000 });
    } catch {
      throw new ServiceUnavailableException('Account check unavailable');
    }
    const profile = response?.profile;
    // Older registrations persisted the literal "status" before "new" was fixed.
    if (
      !profile ||
      profile.id !== id ||
      !['new', 'active', 'status'].includes(profile.status) ||
      ![UserRole.buyer, UserRole.seller].includes(profile.roles)
    ) {
      throw new ForbiddenException();
    }
    request.account = profile;
    return true;
  }
}

@Injectable()
export class SellerGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    return ctx.switchToHttp().getRequest().account?.roles === UserRole.seller;
  }
}
