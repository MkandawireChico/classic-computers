import "server-only";
import { getCartClient, getOrCreateCartId, getCartIdReadOnly } from "./cart";
import { addToCartSchema, updateCartItemSchema, removeCartItemSchema } from "@/schemas/cart";

export type CartActionResult = { success: true } | { success: false; error: string };

/**
 * Confirms a cart_item belongs to the CURRENT caller's cart before any
 * update/delete. This matters most for guests: their mutations run
 * through the service-role client (bypasses RLS), so without this check a
 * guest could pass any cart_item_id — including another cart's — and the
 * admin client would happily modify it. For authenticated customers, RLS
 * (0016) already enforces this too; this is deliberate defense in depth
 * so the same rule holds regardless of which client executes the query.
 */
async function assertOwnsCartItem(client: any, cartItemId: string): Promise<string | null> {
  const currentCartId = await getCartIdReadOnly();
  if (!currentCartId) return null;

  const { data } = await (client.from("cart_items") as any).select("id, cart_id").eq("id", cartItemId).maybeSingle();
  if (!data || data.cart_id !== currentCartId) return null;
  return currentCartId;
}

export async function addToCart(input: unknown): Promise<CartActionResult> {
  const parsed = addToCartSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
  }

  const { productId, variantId, quantity } = parsed.data;
  const client = await getCartClient();
  const cartId = await getOrCreateCartId();

  const { error } = await (client as any).rpc("add_cart_item_quantity", {
    p_cart_id: cartId,
    p_product_id: productId,
    p_variant_id: variantId ?? null,
    p_quantity: quantity,
  });

  if (error) {
    const message = error.message ?? "";
    if (message.includes("Maximum 20")) {
      return { success: false, error: "Maximum 20 of this item per cart. Adjust the quantity before adding more." };
    }
    if (message.includes("exceeds available stock") || message.includes("out of stock")) {
      return { success: false, error: "The requested quantity is not currently available." };
    }
    if (message.includes("not currently available") || message.includes("No inventory record")) {
      return { success: false, error: "This product or configuration is no longer available." };
    }
    console.error("Atomic add-to-cart failed:", { code: error.code, message: error.message });
    return { success: false, error: "Could not add to your cart. Please try again." };
  }

  return { success: true };
}

export async function updateCartItemQuantity(input: unknown): Promise<CartActionResult> {
  const parsed = updateCartItemSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
  }

  const client = await getCartClient();
  const cartId = await getCartIdReadOnly();
  if (!cartId) return { success: false, error: "Item not found in your cart." };

  const { error } = await (client as any).rpc("set_cart_item_quantity", {
    p_cart_id: cartId,
    p_cart_item_id: parsed.data.cartItemId,
    p_quantity: parsed.data.quantity,
  });

  if (error) {
    if (error.message?.includes("exceeds available stock")) {
      return { success: false, error: "The requested quantity exceeds available stock." };
    }
    if (error.message?.includes("not found") || error.message?.includes("not available")) {
      return { success: false, error: "Item not found in your cart." };
    }
    console.error("Atomic cart quantity update failed:", { code: error.code, message: error.message });
    return { success: false, error: "Could not update quantity. Please try again." };
  }

  return { success: true };
}

export async function removeCartItem(input: unknown): Promise<CartActionResult> {
  const parsed = removeCartItemSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid request." };
  }

  const client = await getCartClient();
  const cartId = await getCartIdReadOnly();
  if (!cartId) return { success: false, error: "Item not found in your cart." };

  const { error } = await (client as any).rpc("remove_cart_item", {
    p_cart_id: cartId,
    p_cart_item_id: parsed.data.cartItemId,
  });

  if (error) {
    if (error.message?.includes("not found") || error.message?.includes("not available")) {
      return { success: false, error: "Item not found in your cart." };
    }
    console.error("Atomic cart item removal failed:", { code: error.code, message: error.message });
    return { success: false, error: "Could not remove item. Please try again." };
  }

  return { success: true };
}

export async function clearCart(cartId: string): Promise<CartActionResult> {
  const client = await getCartClient();
  const { error } = await (client.from("cart_items") as any).delete().eq("cart_id", cartId);
  if (error) return { success: false, error: "Could not clear cart. Please try again." };
  return { success: true };
}
