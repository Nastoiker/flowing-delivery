import { ProductCartControls } from "@/features/shopping-card/CartControls";
import { HOST } from "@/helpers/api";
import { getRandomColor } from "@/helpers/getRandomColor";
import { AppImage } from "@/shared/components/image/AppImage";
import { IFood } from "@/shared/interfaces/foods.interface";
import {
  Box,
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  Rating,
  Skeleton,
  Typography,
} from "@mui/material";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
export function FoodCard(props: { food: IFood }) {
  const { food } = props;

  const navigate = useNavigate();
  const ratingProduct = useMemo(
    () =>
      food.ratings.reduce((acc, r) => acc + r.rating, 0) /
        food.ratings.length || 0,
    [food]
  );
  const handleRedirect = (url: string) => {
    navigate(url);
  };
  return (
    <Card sx={{ width: 250, boxShadow: 1 }}>
      <CardActionArea
        onClick={() => {
          handleRedirect(`/menu/${food.id}`);
        }}
      >
        <AppImage
          fallback={
            <Skeleton
              sx={{ bgcolor: "red" }}
              variant="rectangular"
              height={140}
            />
          }
          errorFallback={
            <Skeleton
              color={getRandomColor()}
              variant="rectangular"
              sx={{ bgcolor: "red" }}
              height={140}
            />
          }
          src={`${HOST + food.pictures}`}
          alt={food.title}
          height="140px"
          width="100%"
        />
        <CardContent>
          <Typography variant={"h5"} sx={{ fontWeight: "bold" }}>
            {food.price}₽
          </Typography>
          <Typography gutterBottom sx={{ fontWeight: "bold" }}>
            {food.title}
          </Typography>

          <Typography variant="body2" color="text.secondary">
            Энерг. ценность: {food.calories}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {food.grams} г
          </Typography>
          <Box display="flex" gap="5px" alignContent={"center"}>
            <Rating
              name="half-rating-read"
              defaultValue={ratingProduct}
              precision={0.5}
              readOnly
            />
            <Typography sx={{ fontWeight: "bold" }}>
              {food.ratings.length}
            </Typography>
          </Box>
        </CardContent>
      </CardActionArea>
      <CardActions>
        <ProductCartControls food={food} />
      </CardActions>
    </Card>
  );
}
