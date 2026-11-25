-- Guest checkout is brokered by the server using a cookie-verified cart.
-- The raw order-creation RPC must not be directly callable by anonymous clients.
revoke all on function public.create_order(
  uuid, fulfillment_type_enum, text, text, text, text, uuid, text,
  text, text, text, text
) from anon;
