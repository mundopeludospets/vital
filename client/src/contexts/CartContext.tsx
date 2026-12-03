import React, { createContext, useContext, useEffect, useState } from "react";
import { toast } from "sonner";

export interface CartItem {
  productId: number;
  name: string;
  price: number; // Precio unitario en centavos (ej: 18500 = Bs. 185.00)
  originalPrice?: number;
  imageUrl?: string;
  unit?: string;
  presentationUnit?: string;
  category?: string;
  quantity: number;
  stock: number;
}

interface CartContextType {
  items: CartItem[];
  addItem: (product: any, quantity?: number) => void;
  removeItem: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "vitalia_cart_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((it: any) => it && typeof it.productId === "number")
        .map((it: any) => ({
          ...it,
          price: Number(it.price) || 0,
          quantity: Math.max(1, Number(it.quantity) || 1),
          stock: Number(it.stock) || 20,
          imageUrl: typeof it.imageUrl === "string" ? it.imageUrl.split(",")[0].trim() : "/logo.png",
        }));
    } catch {
      return [];
    }
  });

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.error("Failed to save cart to storage", e);
    }
  }, [items]);

  const addItem = (product: any, quantity = 1) => {
    if (!product || !product.id) return;
    const rawPrice = product.hasDiscount && product.discountPrice ? product.discountPrice : (product.salePrice ?? product.price ?? 0);
    const finalPrice = Math.max(0, Number(rawPrice) || 0);
    const safeQty = Math.max(1, Number(quantity) || 1);
    const safeStock = Math.max(1, Number(product.stock) || 20);
    const safeImage = typeof product.imageUrl === "string" && product.imageUrl.trim()
      ? product.imageUrl.split(",")[0].trim()
      : "/logo.png";

    setItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.productId === product.id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        const newQty = (Number(updated[existingIndex].quantity) || 1) + safeQty;
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: newQty,
          price: finalPrice,
          imageUrl: safeImage,
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            productId: Number(product.id),
            name: String(product.name || "Producto"),
            price: finalPrice,
            originalPrice: Number(product.salePrice) || finalPrice,
            imageUrl: safeImage,
            unit: product.unit || "",
            presentationUnit: product.presentationUnit || "",
            category: product.storefrontCategory || "",
            quantity: safeQty,
            stock: safeStock,
          },
        ];
      }
    });

    toast.success("Agregado al carrito", {
      description: `${product.name} (${safeQty} ud.)`,
      duration: 2500,
      position: "bottom-center",
      action: {
        label: "Ver Carrito",
        onClick: () => setIsDrawerOpen(true),
      },
    });

    setIsDrawerOpen(true);
  };

  const removeItem = (productId: number) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  };

  const updateQuantity = (productId: number, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }
    setItems((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity } : item))
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        totalItems,
        subtotal,
        isDrawerOpen,
        setIsDrawerOpen,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
