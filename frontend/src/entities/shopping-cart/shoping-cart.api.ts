import { api } from "@/helpers/api";
import { IShoppingCart } from "@/shared/interfaces/shopping-cart.interface";

const options = { timeout: 15_000 };

export async function getShoppingCarts(): Promise<{
  data: { shoppingCart: IShoppingCart[] };
}> {
  return api.get("shopping-cart/my", options);
}

export type CartChange =
  | { type: "add"; productId: number }
  | { type: "update"; id: number; count: number }
  | { type: "delete"; id: number };

export function changeShoppingCart(change: CartChange) {
  switch (change.type) {
    case "add":
      return api.post(
        "shopping-cart",
        { productId: change.productId, count: 1 },
        options
      );
    case "update":
      return api.put(
        "shopping-cart",
        { id: change.id, count: change.count },
        options
      );
    case "delete":
      return api.delete(`shopping-cart/${change.id}`, options);
  }
}
