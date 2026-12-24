import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react';

export interface ImageItem {
  url: string;
  title?: string;
  subtitle?: string;
  filename?: string;
}

interface ImageViewerModalProps {
  open: boolean;
  onClose: () => void;
  images: (string | ImageItem)[];
  initialIndex?: number;
  orderInfo?: {
    folio?: string;
    cliente?: string;
    trabajo?: string;
  };
}

export const ImageViewerModal: React.FC<ImageViewerModalProps> = ({
  open,
  onClose,
  images,
  initialIndex = 0,
  orderInfo,
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Normalize image items
  const items: ImageItem[] = images.map((item, idx) => {
    if (typeof item === 'string') {
      const isData = item.startsWith('data:image/');
      const ext = isData ? 'png' : item.split('.').pop()?.split(/[?#]/)[0] || 'jpg';
      const cleanFolio = orderInfo?.folio?.replace(/[^a-zA-Z0-9_-]/g, '') || 'PEDIDO';
      return {
        url: item,
        title: `Muestra #${idx + 1}`,
        subtitle: orderInfo ? `${orderInfo.folio || ''} · ${orderInfo.trabajo || ''}` : undefined,
        filename: `${cleanFolio}_muestra_${idx + 1}.${ext}`,
      };
    }
    return item;
  });

  const currentItem = items[currentIndex] || items[0];

  // Reset controls on image switch or open
  useEffect(() => {
    if (open) {
      setCurrentIndex(Math.min(Math.max(initialIndex, 0), Math.max(items.length - 1, 0)));
      setZoom(1);
      setRotation(0);
    }
  }, [open, initialIndex, items.length]);

  const handlePrev = useCallback(() => {
    if (items.length <= 1) return;
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
    setZoom(1);
    setRotation(0);
  }, [items.length]);

  const handleNext = useCallback(() => {
    if (items.length <= 1) return;
    setCurrentIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
    setZoom(1);
    setRotation(0);
  }, [items.length]);

  // Keyboard controls (Esc to close, Left/Right arrows to navigate)
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, handlePrev, handleNext]);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.5));
  const handleResetZoom = () => {
    setZoom(1);
    setRotation(0);
  };
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  const handleDownload = async () => {
    if (!currentItem?.url) return;
    const filename = currentItem.filename || `muestra_${currentIndex + 1}.png`;

    try {
      if (currentItem.url.startsWith('data:')) {
        const link = document.createElement('a');
        link.href = currentItem.url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }

      // Remote URL fetch
      const res = await fetch(currentItem.url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Fallback
      window.open(currentItem.url, '_blank');
    }
  };

  if (!open || !currentItem) return null;

  return (
    <div
      className="fixed inset-0 z-70 bg-black/85 backdrop-blur-md flex flex-col justify-between p-3 sm:p-5 select-none animate-in fade-in duration-150"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="w-full flex items-center justify-between gap-3 text-white z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 border border-white/10">
            <ImageIcon className="w-5 h-5 text-rose-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white truncate">
                {currentItem.title || `Muestra #${currentIndex + 1}`}
              </span>
              {items.length > 1 && (
                <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-full bg-white/15 text-white/80 shrink-0">
                  {currentIndex + 1} de {items.length}
                </span>
              )}
            </div>
            {(currentItem.subtitle || orderInfo?.cliente) && (
              <p className="text-xs text-white/60 truncate">
                {currentItem.subtitle || `${orderInfo?.folio} · ${orderInfo?.cliente}`}
              </p>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Zoom controls */}
          <div className="hidden sm:flex items-center bg-white/10 rounded-xl p-0.5 border border-white/10">
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Alejar (-)"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="px-2 py-1 text-[11px] font-mono-num font-semibold text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Restablecer tamaño"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Acercar (+)"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {/* Rotate Button */}
          <button
            type="button"
            onClick={handleRotate}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 transition-colors cursor-pointer"
            title="Girar 90°"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {/* Download Button */}
          <button
            type="button"
            onClick={handleDownload}
            className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
            title="Descargar fotografía / archivo a tu equipo"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Descargar imagen</span>
          </button>

          {/* Open full in new tab if remote */}
          {!currentItem.url.startsWith('data:') && (
            <a
              href={currentItem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 transition-colors cursor-pointer"
              title="Abrir en pestaña nueva"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-rose-600/80 text-white border border-white/10 transition-colors cursor-pointer ml-1"
            title="Cerrar (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Display Area */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden my-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Navigation Arrows */}
        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-2 sm:left-4 z-20 p-2.5 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 transition-all cursor-pointer backdrop-blur-xs"
              title="Anterior (Flecha izquierda)"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-2 sm:right-4 z-20 p-2.5 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 transition-all cursor-pointer backdrop-blur-xs"
              title="Siguiente (Flecha derecha)"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Scaled & Rotated Image */}
        <div className="w-full h-full flex items-center justify-center p-2">
          <img
            src={currentItem.url}
            alt={currentItem.title || 'Muestra de diseño'}
            style={{
              transform: `scale(${zoom}) rotate(${rotation}deg)`,
              transition: 'transform 0.18s ease-out',
            }}
            className="max-h-[78vh] max-w-full object-contain rounded-2xl shadow-2xl cursor-grab active:cursor-grabbing border border-white/10"
            draggable={false}
          />
        </div>
      </div>

      {/* Bottom Thumbnail Strip (if multiple images) */}
      {items.length > 1 && (
        <div
          className="w-full flex items-center justify-center gap-2 py-1.5 overflow-x-auto z-10"
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setCurrentIndex(idx);
                setZoom(1);
                setRotation(0);
              }}
              className={`relative rounded-xl overflow-hidden border-2 transition-all p-0.5 cursor-pointer ${
                idx === currentIndex
                  ? 'border-rose-500 scale-105 shadow-lg ring-2 ring-rose-500/40'
                  : 'border-white/20 hover:border-white/50 opacity-60 hover:opacity-100'
              }`}
            >
              <img
                src={item.url}
                alt={`Miniatura ${idx + 1}`}
                className="w-12 h-12 sm:w-14 sm:h-14 object-cover rounded-lg"
              />
              <span className="absolute bottom-0.5 right-1 text-[9px] font-bold text-white bg-black/70 px-1 rounded">
                #{idx + 1}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
