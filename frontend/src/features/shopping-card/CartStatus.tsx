import { Alert, Button, Typography } from "@mui/material";
import { useShoppingCart } from "./hooks/useCrudShoppingCard";

export function CartStatus({
  cart,
}: {
  cart: ReturnType<typeof useShoppingCart>;
}) {
  if (cart.isError) {
    return (
      <Alert
        severity="warning"
        action={
          <Button
            disabled={cart.isFetching}
            onClick={() => cart.refetch()}
            color="inherit"
          >
            Повторить
          </Button>
        }
      >
        {cart.data
          ? "Не удалось обновить корзину. Показаны последние полученные данные."
          : "Не удалось загрузить корзину."}
      </Alert>
    );
  }
  if (!cart.data)
    return <Typography role="status">Загружаем корзину…</Typography>;
  if (!cart.data.data.shoppingCart.length) {
    return (
      <Typography margin="20px 0" variant="h5">
        В вашей корзине пока пусто
      </Typography>
    );
  }
  return null;
}
