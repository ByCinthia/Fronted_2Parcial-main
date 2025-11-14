/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState } from "react";

export type CartItem = {
  variant_id: number;
  product_id: number;
  product_name: string;
  size?: string;
  color?: string;
  quantity: number;
  price: number;
  stock_available: number;
  is_available: boolean;
  image_url?: string;
};

type CartContextValue = {
  items: CartItem[];
  addVariant: (item: CartItem) => void;
  removeItem: (variantId: number) => void;
  updateQuantity: (variantId: number, quantity: number) => void;
  clear: () => void;
  total: number;
  itemCount: number;
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem("cart_items");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(item =>
          item.variant_id &&
          item.product_id &&
          item.quantity > 0 &&
          item.price > 0
        );
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("cart_items", JSON.stringify(items));
  }, [items]);

  const addVariant = (newItem: CartItem) => {
    setItems(prev => {
      const existingIndex = prev.findIndex(item => item.variant_id === newItem.variant_id);
      if (existingIndex >= 0) {
        // Ya existe, sumar cantidad
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + newItem.quantity }
            : item
        );
      } else {
        // Nuevo ítem
        return [...prev, newItem];
      }
    });
  };

  const removeItem = (variantId: number) => {
    setItems(prev => prev.filter(item => item.variant_id !== variantId));
  };

  const updateQuantity = (variantId: number, quantity: number) => {
    if (quantity <= 0) {
      removeItem(variantId);
      return;
    }
    setItems(prev => prev.map(item =>
      item.variant_id === variantId
        ? { ...item, quantity: Math.min(quantity, item.stock_available) }
        : item
    ));
  };

  const clear = () => setItems([]);

  const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider value={{
      items,
      addVariant,
      removeItem,
      updateQuantity,
      clear,
      total,
      itemCount
    }}>
      {children}
    </CartContext.Provider>
  );
}