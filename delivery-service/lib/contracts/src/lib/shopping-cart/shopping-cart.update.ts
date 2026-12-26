import { IShoppingCart } from '@delivery-service/interfaces';
import { IsObject, IsNumber } from 'class-validator';

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ShoppingCardUpdate {
  export const topic = 'shopping-card.update.command';

  export class Request {
    @IsNumber()
    userId: number;
    @IsObject()
    shoppingCart: Pick<IShoppingCart, 'id' | 'count'>;
  }

  export class Response {
    shoppingCard: IShoppingCart | undefined;
  }
}
