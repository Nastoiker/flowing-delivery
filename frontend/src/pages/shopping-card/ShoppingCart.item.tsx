import { CartQuantity } from "@/features/shopping-card/CartControls";
import { HOST } from "@/helpers/api";
import { AppImage } from "@/shared/components/image/AppImage";
import { IShoppingCart } from "@/shared/interfaces/shopping-cart.interface";
import { Box, Skeleton } from "@mui/material";
import styled from "styled-components";

const Actions = styled.div`
  display: flex;
  gap: 40px;
  align-items: center;
  align-self: flex-start;
  flex-wrap: wrap;
`;
const Description = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const Name = styled.div`
  color: var(--text-color);
  font-size: 18px;
  font-style: normal;
  font-weight: 600;
  line-height: normal;
`;

export const Price = styled.div`
  color: var(--primary-color);
  font-size: 16px;
  font-style: normal;
  font-weight: 600;
  line-height: normal;
`;

const Wrapper = styled.div`
  max-width: 700px;
  flex-direction: column;
  display: flex;
  gap: 50px;
  margin: 50px 0;
`;
export const ShoppingCartItem = ({
  shoppingCart,
}: {
  shoppingCart: IShoppingCart;
}) => {
  return (
    <Wrapper>
      <Actions>
        <Box display={"flex"} alignItems={"center"} gap="40px">
          {shoppingCart.product && (
            <AppImage
              fallback={
                <Skeleton variant="rectangular" width={140} height={140} />
              }
              src={`${HOST + shoppingCart.product.pictures}`}
              alt={shoppingCart.product.title}
              height="100px"
              width="100px"
            />
          )}
          <Description>
            <Name>{shoppingCart.product?.title ?? "Недоступный товар"}</Name>
            {shoppingCart.product && (
              <Price>Цена: {shoppingCart.product.price}₽</Price>
            )}
          </Description>
        </Box>

        <CartQuantity item={shoppingCart} />
      </Actions>
      <Price>Итоговая сумма: {shoppingCart.totalPrice}₽</Price>
    </Wrapper>
  );
};
