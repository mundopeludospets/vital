import React, { createContext, useContext, useEffect, useState } from "react";
import { toast } from "sonner";

interface FavoritesContextType {
  favoriteIds: number[];
  toggleFavorite: (productId: number, productName?: string) => void;
  isFavorite: (productId: number) => boolean;
  totalFavorites: number;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

const FAVORITES_STORAGE_KEY = "vitalia_favorites_v1";

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch (e) {
      console.error("Failed to save favorites to storage", e);
    }
  }, [favoriteIds]);

  const toggleFavorite = (productId: number, productName?: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(productId);
      if (exists) {
        toast.info(productName ? `Quitado de favoritos: ${productName}` : "Quitado de favoritos", {
          duration: 2000,
          position: "bottom-center",
        });
        return prev.filter((id) => id !== productId);
      } else {
        toast.success(productName ? `Guardado en favoritos: ${productName}` : "Guardado en favoritos", {
          duration: 2000,
          position: "bottom-center",
        });
        return [...prev, productId];
      }
    });
  };

  const isFavorite = (productId: number) => favoriteIds.includes(productId);

  return (
    <FavoritesContext.Provider
      value={{
        favoriteIds,
        toggleFavorite,
        isFavorite,
        totalFavorites: favoriteIds.length,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites must be used within a FavoritesProvider");
  }
  return context;
}
