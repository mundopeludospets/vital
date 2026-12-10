import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  ExternalLink,
} from "lucide-react";
import { optimizeImageUrl } from "@/lib/images";
import { formatCurrency } from "@/lib/currency";

interface ImageLightboxProps {
  isOpen: boolean;
  images: string[];
  initialIndex?: number;
  title: string;
  productId?: number;
  priceCents?: number;
  onAddToCart?: () => void;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;

export function ImageLightbox({
  isOpen,
  images,
  initialIndex = 0,
  title,
  productId,
  priceCents,
  onAddToCart,
  onClose,
}: ImageLightboxProps) {
  const [, setLocation] = useLocation();
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [justAdded, setJustAdded] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const panStartRef = useRef<{
    x: number;
    y: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);

  const validImages = images.length > 0 ? images : ["/logo.png"];

  const handleManualClose = useCallback(() => {
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onCloseRef.current();
  }, []);

  const handleOpenProductPage = useCallback(() => {
    if (!productId) return;
    const hadLightboxHistory = pushedHistoryRef.current;
    pushedHistoryRef.current = false;
    onCloseRef.current();
    setLocation(`/producto/${productId}`, { replace: hadLightboxHistory });
    window.scrollTo({ top: 0 });
  }, [productId, setLocation]);

  useEffect(() => {
    if (isOpen) {
      setIndex(Math.min(Math.max(0, initialIndex), validImages.length - 1));
      setScale(1);
      setOffset({ x: 0, y: 0 });
    }
  }, [isOpen, initialIndex, validImages.length]);

  // Registrar entrada en el historial para que el botón "Atrás" del móvil cierre el visor sin salir de la app
  useEffect(() => {
    if (!isOpen) return;

    if (!pushedHistoryRef.current) {
      window.history.pushState(
        { ...(window.history.state || {}), __vitaliaLightbox: true },
        "",
        window.location.href
      );
      pushedHistoryRef.current = true;
    }

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isOpen]);

  // Bloquear scroll del body y escuchar teclado (Esc / flechas)
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleManualClose();
      if (e.key === "ArrowLeft" && validImages.length > 1) {
        setIndex((i) => (i - 1 + validImages.length) % validImages.length);
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
      if (e.key === "ArrowRight" && validImages.length > 1) {
        setIndex((i) => (i + 1) % validImages.length);
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, handleManualClose, validImages.length]);

  if (!isOpen) return null;

  const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

  const clampOffset = (x: number, y: number, currentScale: number) => {
    if (currentScale <= 1) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const maxX = rect ? (rect.width * (currentScale - 1)) / 2 : 240;
    const maxY = rect ? (rect.height * (currentScale - 1)) / 2 : 240;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const resetZoom = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const changeSlide = (nextIdx: number) => {
    setIndex((nextIdx + validImages.length) % validImages.length);
    resetZoom();
  };

  const zoomBy = (delta: number) => {
    const next = clampScale(Number((scale + delta).toFixed(2)));
    setScale(next);
    if (next <= 1) {
      setOffset({ x: 0, y: 0 });
    } else {
      setOffset((prev) => clampOffset(prev.x, prev.y, next));
    }
  };

  // Gestos táctiles nativos: pellizco con 2 dedos (pinch-to-zoom), arrastre y doble toque
  const getTouchDist = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      pinchStartRef.current = {
        dist: getTouchDist(e.touches[0], e.touches[1]),
        scale,
      };
      panStartRef.current = null;
      swipeStartXRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        // Doble toque: alterna entre 1x y 2.5x
        if (scale > 1.1) {
          resetZoom();
        } else {
          setScale(2.5);
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scale > 1) {
        panStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          origX: offset.x,
          origY: offset.y,
          moved: false,
        };
      } else {
        swipeStartXRef.current = e.touches[0].clientX;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      const nextScale = clampScale(pinchStartRef.current.scale * ratio);
      setScale(nextScale);
      setOffset((prev) => clampOffset(prev.x, prev.y, nextScale));
      return;
    }

    if (e.touches.length === 1 && scale > 1 && panStartRef.current) {
      const dx = e.touches[0].clientX - panStartRef.current.x;
      const dy = e.touches[0].clientY - panStartRef.current.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        panStartRef.current.moved = true;
      }
      setOffset(
        clampOffset(
          panStartRef.current.origX + dx,
          panStartRef.current.origY + dy,
          scale
        )
      );
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
    if (
      e.touches.length === 0 &&
      scale <= 1 &&
      swipeStartXRef.current !== null &&
      validImages.length > 1
    ) {
      const endX = e.changedTouches[0]?.clientX;
      if (typeof endX === "number") {
        const diff = endX - swipeStartXRef.current;
        if (Math.abs(diff) > 55) {
          changeSlide(diff < 0 ? index + 1 : index - 1);
        }
      }
    }
    swipeStartXRef.current = null;
    panStartRef.current = null;
  };

  // Arrastre y rueda de ratón en escritorio
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (scale <= 1) return;
    e.preventDefault();
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!panStartRef.current || scale <= 1) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setOffset(
      clampOffset(
        panStartRef.current.origX + dx,
        panStartRef.current.origY + dy,
        scale
      )
    );
  };

  const handleMouseUp = () => {
    panStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 0.35 : -0.35);
  };

  const activeSrc = optimizeImageUrl(validImages[index], 1600);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vista ampliada de ${title}`}
      className="fixed inset-0 z-[100] bg-black/95 text-white flex flex-col font-['Manrope'] select-none"
    >
      {/* Barra superior */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-black/60 backdrop-blur-md border-b border-white/10 shrink-0">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-bold text-white truncate">
            {title}
          </p>
          <p className="text-[11px] text-white/60">
            {validImages.length > 1
              ? `Foto ${index + 1} de ${validImages.length} · `
              : ""}
            Pellizca con 2 dedos o toca 2 veces para ampliar ({Math.round(scale * 100)}%)
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => zoomBy(-0.5)}
            disabled={scale <= MIN_SCALE}
            aria-label="Alejar imagen"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 transition-colors"
          >
            <ZoomOut size={18} />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(0.5)}
            disabled={scale >= MAX_SCALE}
            aria-label="Acercar imagen"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 transition-colors"
          >
            <ZoomIn size={18} />
          </button>
          {scale > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Restablecer zoom"
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            >
              <RotateCcw size={17} />
            </button>
          )}
          <button
            type="button"
            onClick={handleManualClose}
            aria-label="Cerrar vista ampliada"
            className="p-2 rounded-full bg-white/15 hover:bg-white/30 text-white ml-1 transition-colors"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Área principal con soporte táctil pinch-to-zoom */}
      <div
        ref={stageRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onClick={(e) => {
          if (e.target === stageRef.current && scale <= 1) {
            handleManualClose();
          }
        }}
        style={{ touchAction: "none" }}
        className={`relative flex-1 flex items-center justify-center overflow-hidden p-3 sm:p-6 ${
          scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
        }`}
      >
        {validImages.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              changeSlide(index - 1);
            }}
            aria-label="Foto anterior"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15"
          >
            <ChevronLeft size={22} />
          </button>
        )}

        <img
          src={activeSrc}
          alt={`${title} - vista ${index + 1}`}
          draggable={false}
          onClick={(e) => {
            e.stopPropagation();
            if (window.matchMedia("(pointer: fine)").matches && scale === 1) {
              zoomBy(1.2);
            }
          }}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: pinchStartRef.current || panStartRef.current ? "none" : "transform 180ms ease-out",
          }}
          className="max-h-full max-w-full object-contain rounded-xl bg-white/5 select-none"
        />

        {validImages.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              changeSlide(index + 1);
            }}
            aria-label="Siguiente foto"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15"
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {/* Miniaturas y barra de acción inferior */}
      <div className="bg-black/75 backdrop-blur-md border-t border-white/10 px-4 py-3 space-y-2.5 shrink-0">
        {validImages.length > 1 && (
          <div className="flex items-center justify-center gap-2 overflow-x-auto pb-0.5">
            {validImages.map((imgUrl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => changeSlide(idx)}
                className={`w-12 h-12 rounded-xl overflow-hidden border-2 bg-white p-1 shrink-0 transition-all ${
                  idx === index
                    ? "border-[#108A11] scale-105"
                    : "border-white/20 opacity-60 hover:opacity-100"
                }`}
              >
                <img
                  src={optimizeImageUrl(imgUrl, 160)}
                  alt={`${title} miniatura ${idx + 1}`}
                  className="w-full h-full object-contain"
                />
              </button>
            ))}
          </div>
        )}

        {(onAddToCart || productId) && (
          <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
            {typeof priceCents === "number" && priceCents > 0 && (
              <div className="text-sm sm:text-base font-extrabold text-[#4ADE80]">
                {formatCurrency(priceCents)}
              </div>
            )}
            <div className="flex items-center gap-2 ml-auto">
              {productId && (
                <button
                  type="button"
                  onClick={handleOpenProductPage}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
                >
                  <ExternalLink size={13} />
                  <span>Ver ficha</span>
                </button>
              )}
              {onAddToCart && (
                <button
                  type="button"
                  onClick={() => {
                    onAddToCart();
                    setJustAdded(true);
                    setTimeout(() => setJustAdded(false), 1200);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#108A11] hover:bg-[#005E31] text-white text-xs font-extrabold transition-colors"
                >
                  <ShoppingBag size={14} />
                  <span>{justAdded ? "¡Agregado!" : "Agregar"}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
