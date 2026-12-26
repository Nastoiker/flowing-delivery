import {
  changeShoppingCart,
  getShoppingCarts,
} from "@/entities/shopping-cart/shoping-cart.api";
import { useCurrentUser } from "@/entities/user/hooks/useCurrentUser";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "react-query";

const cartKey = "shopping-carts";

function cartMessage(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  switch (status) {
    case 400:
      return "Проверьте товар и количество.";
    case 401:
      return "Войдите снова, чтобы изменить корзину.";
    case 404:
      return "Товар или позиция корзины больше не доступны.";
    case 409:
      return "Состав корзины или остаток товара изменился. Проверьте количество.";
    case 503:
      return "Корзина временно недоступна. Попробуйте позже.";
    default:
      return "Не удалось подтвердить изменение. Проверьте корзину перед повтором.";
  }
}

export function useShoppingCart() {
  const user = useCurrentUser();
  const changing = useIsMutating(cartKey);
  const ordering = useIsMutating("createOrder");
  const query = useQuery([cartKey, user.id], getShoppingCarts, {
    enabled: Boolean(user.id),
    staleTime: 30_000,
    retry: false,
  });
  return {
    ...query,
    locked:
      !query.data ||
      query.isFetching ||
      query.isError ||
      changing > 0 ||
      ordering > 0,
  };
}

export function useChangeShoppingCart() {
  const client = useQueryClient();
  const user = useCurrentUser();
  return useMutation([cartKey, user.id], changeShoppingCart, {
    retry: false,
    onError: (error) => {
      toast.error(cartMessage(error), { id: "cart-change" });
    },
    // A timeout may happen after a write. Reconcile with the server, never replay the write.
    onSettled: async () => {
      void client.invalidateQueries("foods");
      void client.invalidateQueries("food-by-id");
      await client.invalidateQueries([cartKey, user.id]);
    },
  });
}
