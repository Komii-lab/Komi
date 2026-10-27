"use client";

import { forwardRef, useEffect, useRef, useState } from "react";

type LazyVideoProps = React.VideoHTMLAttributes<HTMLVideoElement> & {
  src: string;
  poster?: string;
  rootMargin?: string;
};

/**
 * Video que no descarga su archivo hasta que está cerca del viewport.
 * El poster se muestra mientras tanto. Esto evita que la landing descargue
 * videos de secciones que el visitante nunca llega a ver.
 */
const LazyVideo = forwardRef<HTMLVideoElement, LazyVideoProps>(function LazyVideo(
  { src, poster, rootMargin = "250px", autoPlay = true, ...props },
  forwardedRef
) {
  const localRef = useRef<HTMLVideoElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setShouldLoad(true), 0);
      return () => window.clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  useEffect(() => {
    const el = localRef.current;
    if (!el || !shouldLoad || !autoPlay) return;
    el.muted = true;
    el.play().catch(() => {});
  }, [shouldLoad, autoPlay]);

  return (
    <video
      ref={(node) => {
        localRef.current = node;
        if (typeof forwardedRef === "function") forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      }}
      src={shouldLoad ? src : undefined}
      poster={poster}
      preload="none"
      autoPlay={autoPlay}
      {...props}
    />
  );
});

export default LazyVideo;
