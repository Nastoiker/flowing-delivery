import { useMyPurchasedOrdersByUserId } from "@/entities/orders/hooks/useCrudOrders";
import {
  useCreateReview,
  useReviewByFoodId,
} from "@/entities/review/hooks/useReview";
import { useCurrentUser } from "@/entities/user/hooks/useCurrentUser";
import { ReviewForm } from "@/features/review/ReviewForm";
import { ReviewWrapper } from "@/features/review/ReviewWrapper";
import { ProductCartControls } from "@/features/shopping-card/CartControls";
import { HOST } from "@/helpers/api";
import { AppImage } from "@/shared/components/image/AppImage";
import { useFoodById } from "@/shared/food/hooks/useCrudFood";
import { IReview } from "@/shared/interfaces/review.interface";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import {
  PencilLine,
  Star,
} from "@phosphor-icons/react";
import DOMPurify from "dompurify";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import styled from "styled-components";
import { RatingQuantity } from "../Review/ui/RatingQuantity";
const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;
const WrapperMain = styled.div`
  display: flex;
  margin: 50px 0;
  gap: 50px;
  flex-wrap: wrap;
`;
export const FoodById = () => {
  const { id } = useParams();
  const { data, isError, isLoading } = useFoodById(Number(id));
  const { createReview, isCreatingComment } = useCreateReview();
  const currentUser = useCurrentUser();
  const redirect = useNavigate();
  const { data: purchasedOrders, isError: isErrorPurchasedOrders } =
    useMyPurchasedOrdersByUserId();
  const isBuyed =
    purchasedOrders &&
    purchasedOrders.data.orders.some((f) =>
      f?.products?.some((p) => p.id === Number(id))
    );
  const [sort, setSort] = useState({ field: "createdAt", direction: "asc" });
  const handleChangeSort = (field, direction) => {
    setSort((prev) => ({ ...prev, field, direction }));
  };
  const { data: reviews } = useReviewByFoodId({ foodId: Number(id), sort });
  if (isError || !data || !reviews) {
    return null;
  }
  const santizeDesc = DOMPurify.sanitize(data?.data.food.description);
  const ratingProduct =
    data.data.food.ratings.reduce((acc, r) => acc + r.rating, 0) /
      data.data.food.ratings.length || 0;
  const submitComment = async (
    review: Omit<IReview, "id" | "userId" | "foodId">,
    hasReview: boolean
  ) => {
    await createReview({ foodId: Number(id), ...review }, hasReview);
  };
  return (
    <div>
      <WrapperMain>
        <Box maxWidth={"500px"}>
          <AppImage
            fallback={
              <Skeleton variant="rectangular" height={500} width={330} />
            }
            errorFallback={
              <Skeleton variant="rectangular" height={500} width={330} />
            }
            src={`${HOST + data?.data.food.pictures}`}
            alt={data?.data.food.title}
            height="100%"
            width="100%"
          />
        </Box>

        <Wrapper>
          <Box gap="20px" display={"flex"} flexWrap="wrap" margin={"50px 0"}>
            <Typography variant="h3">{data?.data.food.title}</Typography>
            <Box display={"flex"} gap="5px" alignItems={"center"}>
              <Typography variant="h3">{ratingProduct}</Typography>
              <Star size="40px" />
            </Box>
          </Box>

          <div
            style={{ fontSize: "20px" }}
            dangerouslySetInnerHTML={{ __html: santizeDesc }}
          />
          <Typography variant={"h5"} sx={{ fontWeight: "bold" }}>
            {data?.data.food.price}₽
          </Typography>
          <Typography>Энерг. ценность : {data?.data.food.calories}</Typography>
          <Typography>Вес: {data?.data.food.grams}г</Typography>

          <ProductCartControls food={data.data.food} />
          {currentUser.roles && currentUser.roles === 1 && (
            <Button
              variant="contained"
              sx={{ width: "50px" }}
              onClick={() => redirect(`/admin/menu/${data.data.food.id}`)}
            >
              <PencilLine />
            </Button>
          )}
        </Wrapper>
      </WrapperMain>

      <Box
        margin="50px 0"
        display="flex"
        alignItems="start"
        flexWrap="wrap"
        justifyContent="space-between"
      >
        {isBuyed ? (
          <ReviewForm
            ratingUser={
              data?.data?.food?.ratings.find((r) => r.userId === currentUser.id)
                ?.rating
            }
            loading={isCreatingComment}
            onReviewSave={submitComment}
          />
        ) : (
          <Typography variant="h5">
            Купите товар, чтобы оставить отзыв
          </Typography>
        )}

        <RatingQuantity ratings={data?.data?.food?.ratings} />
      </Box>

      <ReviewWrapper
        onChangeSort={handleChangeSort}
        reviews={reviews.data.reviews}
      />
    </div>
  );
};
