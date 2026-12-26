import { useCurrentUser } from "@/entities/user/hooks/useCurrentUser";
import { IFood } from "@/shared/interfaces/foods.interface";
import { IShoppingCart } from "@/shared/interfaces/shopping-cart.interface";
import { Button, IconButton, Stack } from "@mui/material";
import { Basket, Minus, Plus, Trash } from "@phosphor-icons/react";
import {
  useChangeShoppingCart,
  useShoppingCart,
} from "./hooks/useCrudShoppingCard";

export function ProductCartControls({ food }: { food: IFood }) {
  const { data, isError, isFetching, refetch, locked } = useShoppingCart();
  const user = useCurrentUser();
  const { mutate } = useChangeShoppingCart();
  const item = data?.data.shoppingCart.find((p) => p.productId === food.id);
  if (isError) {
    return (
      <Button disabled={isFetching} onClick={() => refetch()}>
        Обновить корзину
      </Button>
    );
  }
  if (item) return <CartQuantity item={item} />;
  if (user.id && !data) return <span>Загружаем корзину…</span>;
  return (
    <Button
      aria-label={`Добавить в корзину: ${food.title}`}
      disabled={locked || food.count <= 0 || food.in_stock <= 0 || !user.email}
      onClick={() => mutate({ type: "add", productId: food.id })}
      variant="contained"
    >
      <Basket />
      <Plus size={13} />
    </Button>
  );
}

export function CartQuantity({ item }: { item: IShoppingCart }) {
  const { locked } = useShoppingCart();
  const { mutate } = useChangeShoppingCart();
  const { id, count, product } = item;
  const title = product?.title ?? "Недоступный товар";
  return (
    <Stack direction="row" spacing={2} alignItems="center">
      <IconButton
        aria-label={`Уменьшить количество: ${title}`}
        disabled={locked}
        onClick={() => mutate({ type: "update", id, count: count - 1 })}
      >
        <Minus />
      </IconButton>
      <span aria-live="polite">{count}</span>
      <IconButton
        aria-label={`Увеличить количество: ${title}`}
        disabled={locked || !product}
        onClick={() => mutate({ type: "update", id, count: count + 1 })}
      >
        <Plus />
      </IconButton>
      <IconButton
        aria-label={`Удалить из корзины: ${title}`}
        disabled={locked}
        onClick={() => mutate({ type: "delete", id })}
      >
        <Trash />
      </IconButton>
    </Stack>
  );
}
