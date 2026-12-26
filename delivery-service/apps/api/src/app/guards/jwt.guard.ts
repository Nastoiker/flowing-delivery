import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Observable } from 'rxjs';

@Injectable()
export class JWTAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(
    ctx: ExecutionContext
  ): boolean | Promise<boolean> | Observable<boolean> {
    const request = ctx.switchToHttp().getRequest();
    const headers = request.headers;
    const token = /^Bearer ([^\s]+)$/i.exec(headers.authorization)?.[1];
    if (!token) throw new UnauthorizedException();
    try {
      const decodedToken = this.jwtService.verify(token);
      if (!Number.isSafeInteger(decodedToken.id) || decodedToken.id <= 0)
        throw new UnauthorizedException();
      request.user = decodedToken.id;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
