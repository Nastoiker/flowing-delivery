-- Empty legacy database structure. Demo records live in deploy/server/demo.sql.
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

CREATE TABLE public."Categories" (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    slug character varying(255) NOT NULL,
    "parentId" integer,
    pictures character varying(255),
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);

CREATE SEQUENCE public."Categories_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."Categories_id_seq" OWNED BY public."Categories".id;

CREATE TABLE public."Comments" (
    id integer NOT NULL,
    title character varying(255),
    advantage character varying(255),
    flaws character varying(255),
    status integer,
    anonymously boolean DEFAULT false,
    description text,
    pictures character varying(255),
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "userId" integer,
    "productId" integer
);

CREATE SEQUENCE public."Comments_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."Comments_id_seq" OWNED BY public."Comments".id;

CREATE TABLE public."Food" (
    id integer NOT NULL,
    title character varying(255),
    price integer DEFAULT 0,
    count integer DEFAULT 0,
    calories integer DEFAULT 0,
    grams integer DEFAULT 0,
    in_stock integer DEFAULT 0,
    description character varying(255),
    pictures character varying(255),
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "categoryId" integer
);

CREATE SEQUENCE public."Food_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."Food_id_seq" OWNED BY public."Food".id;

CREATE TABLE public."LikeComments" (
    id integer NOT NULL,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "userId" integer,
    "commentId" integer
);

CREATE SEQUENCE public."LikeComments_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."LikeComments_id_seq" OWNED BY public."LikeComments".id;

CREATE TABLE public."OrderFoods" (
    quantity integer,
    "orderId" integer NOT NULL,
    "foodId" integer NOT NULL
);

CREATE TABLE public."Orders" (
    id integer NOT NULL,
    status character varying(255),
    "deliveryAddress" character varying(255),
    "priceFood" double precision,
    "deliveryPrice" double precision,
    "isPickUp" boolean DEFAULT false,
    completed boolean DEFAULT false,
    "isPaid" boolean DEFAULT false,
    "totalPrice" double precision,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "userId" integer
);

CREATE SEQUENCE public."Orders_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."Orders_id_seq" OWNED BY public."Orders".id;

CREATE TABLE public."Purchases" (
    id integer NOT NULL,
    "userId" integer,
    "foodId" integer,
    "orderId" integer,
    quantity integer,
    "totalPrice" double precision,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);

CREATE SEQUENCE public."Purchases_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."Purchases_id_seq" OWNED BY public."Purchases".id;

CREATE TABLE public."Ratings" (
    id integer NOT NULL,
    rating integer,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "userId" integer,
    "foodId" integer
);

CREATE SEQUENCE public."Ratings_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."Ratings_id_seq" OWNED BY public."Ratings".id;

CREATE TABLE public."ShoppingCarts" (
    id integer NOT NULL,
    "userId" integer,
    "purchaseState" character varying(255),
    "productId" integer DEFAULT 0,
    "totalPrice" integer DEFAULT 0,
    count integer DEFAULT 1,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);

CREATE SEQUENCE public."ShoppingCarts_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."ShoppingCarts_id_seq" OWNED BY public."ShoppingCarts".id;

CREATE TABLE public."Users" (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    status character varying(255),
    surname character varying(255) NOT NULL,
    username character varying(255) NOT NULL,
    phone character varying(255),
    email character varying(255),
    password character varying(255) NOT NULL,
    roles integer,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);

CREATE SEQUENCE public."Users_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public."Users_id_seq" OWNED BY public."Users".id;

ALTER TABLE ONLY public."Categories" ALTER COLUMN id SET DEFAULT nextval('public."Categories_id_seq"'::regclass);

ALTER TABLE ONLY public."Comments" ALTER COLUMN id SET DEFAULT nextval('public."Comments_id_seq"'::regclass);

ALTER TABLE ONLY public."Food" ALTER COLUMN id SET DEFAULT nextval('public."Food_id_seq"'::regclass);

ALTER TABLE ONLY public."LikeComments" ALTER COLUMN id SET DEFAULT nextval('public."LikeComments_id_seq"'::regclass);

ALTER TABLE ONLY public."Orders" ALTER COLUMN id SET DEFAULT nextval('public."Orders_id_seq"'::regclass);

ALTER TABLE ONLY public."Purchases" ALTER COLUMN id SET DEFAULT nextval('public."Purchases_id_seq"'::regclass);

ALTER TABLE ONLY public."Ratings" ALTER COLUMN id SET DEFAULT nextval('public."Ratings_id_seq"'::regclass);

ALTER TABLE ONLY public."ShoppingCarts" ALTER COLUMN id SET DEFAULT nextval('public."ShoppingCarts_id_seq"'::regclass);

ALTER TABLE ONLY public."Users" ALTER COLUMN id SET DEFAULT nextval('public."Users_id_seq"'::regclass);

ALTER TABLE ONLY public."Categories"
    ADD CONSTRAINT "Categories_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."Comments"
    ADD CONSTRAINT "Comments_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."Food"
    ADD CONSTRAINT "Food_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."LikeComments"
    ADD CONSTRAINT "LikeComments_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."OrderFoods"
    ADD CONSTRAINT "OrderFoods_pkey" PRIMARY KEY ("orderId", "foodId");

ALTER TABLE ONLY public."Orders"
    ADD CONSTRAINT "Orders_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."Purchases"
    ADD CONSTRAINT "Purchases_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."Ratings"
    ADD CONSTRAINT "Ratings_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."ShoppingCarts"
    ADD CONSTRAINT "ShoppingCarts_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY public."Users"
    ADD CONSTRAINT "Users_email_key" UNIQUE (email);

ALTER TABLE ONLY public."Users"
    ADD CONSTRAINT "Users_pkey" PRIMARY KEY (id);

CREATE UNIQUE INDEX ratings_user_id_food_id ON public."Ratings" USING btree ("userId", "foodId");

CREATE UNIQUE INDEX shopping_carts_user_id_product_id ON public."ShoppingCarts" USING btree ("userId", "productId");

ALTER TABLE ONLY public."Categories"
    ADD CONSTRAINT "Categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES public."Categories"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."Comments"
    ADD CONSTRAINT "Comments_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Food"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."Comments"
    ADD CONSTRAINT "Comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Users"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."Food"
    ADD CONSTRAINT "Food_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES public."Categories"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."LikeComments"
    ADD CONSTRAINT "LikeComments_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES public."Comments"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."LikeComments"
    ADD CONSTRAINT "LikeComments_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Users"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."OrderFoods"
    ADD CONSTRAINT "OrderFoods_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES public."Food"(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY public."OrderFoods"
    ADD CONSTRAINT "OrderFoods_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES public."Orders"(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY public."Orders"
    ADD CONSTRAINT "Orders_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Users"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."Purchases"
    ADD CONSTRAINT "Purchases_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES public."Food"(id) ON UPDATE CASCADE;

ALTER TABLE ONLY public."Purchases"
    ADD CONSTRAINT "Purchases_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES public."Orders"(id) ON UPDATE CASCADE;

ALTER TABLE ONLY public."Purchases"
    ADD CONSTRAINT "Purchases_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Users"(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY public."Ratings"
    ADD CONSTRAINT "Ratings_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES public."Food"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."Ratings"
    ADD CONSTRAINT "Ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Users"(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY public."ShoppingCarts"
    ADD CONSTRAINT "ShoppingCarts_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Food"(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY public."ShoppingCarts"
    ADD CONSTRAINT "ShoppingCarts_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."Users"(id) ON UPDATE CASCADE ON DELETE CASCADE;
