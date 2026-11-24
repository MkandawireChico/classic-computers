import "server-only";
import { getCartClient, getOrCreateCartId, getCartIdReadOnly } from "./cart";
import { addToCartSchema, updateCartItemSchema, removeCartItemSchema } from "@/schemas/cart";

export type CartActionResult = { success: true } | { success: false; error: string };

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
    if (error.message?.includes("configuration is no longer available")) {
      return { success: false, error: "This configuration is no longer available. Remove it from your cart and choose an active configuration." };
    }
    if (error.message?.includes("product is no longer available")) {
      return { success: false, error: "This product is no longer available. Remove it from your cart." };
    }
    if (error.message?.includes("currently out of stock") || error.message?.includes("No inventory record")) {
      return { success: false, error: "This item is no longer available in the requested quantity. Review your cart before continuing." };
    }
    if (error.message?.includes("not found") || error.message?.includes("not available") || error.message?.includes("Cart is not available")) {
      return { success: false, error: "Item not found in your cart. Refresh the page and try again." };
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
  const currentCartId = await getCartIdReadOnly();
  if (!currentCartId || currentCartId !== cartId) {
    return { success: false, error: "Cart not found." };
  }

  const { error } = await (client as any).rpc("clear_cart_items", {
    p_cart_id: currentCartId,
  });
  if (error) {
    console.error("Atomic cart clearing failed:", { code: error.code, message: error.message });
    return { success: false, error: "Could not clear cart. Please try again." };
  }
  return { success: true };
}
