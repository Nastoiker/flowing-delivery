import { IsInt, Max, Min } from 'class-validator';

export const MAX_CART_INTEGER = 2_147_483_647;

export class CreateShoppingCartDto {
  @IsInt()
  @Min(1)
  @Max(MAX_CART_INTEGER)
  productId: number;

  @IsInt()
  @Min(1)
  @Max(MAX_CART_INTEGER)
  count: number;
}

export class UpdateShoppingCartDto {
  @IsInt()
  @Min(1)
  @Max(MAX_CART_INTEGER)
  id: number;

  @IsInt()
  @Min(0)
  @Max(MAX_CART_INTEGER)
  count: number;
}
