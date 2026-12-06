'use client'

/**
 * Student photos come from the access-checked /photo route, which renders a
 * square crop at a handful of fixed widths. Everything else (the placeholder,
 * static assets, blob: previews of a new upload) is used as-is.
 */
const MAX_WIDTH = 384;

export default function cygImgLoader({ src, width }: { src: string, width: number }) {
    if (!src.startsWith("/photo/")) return src;

    const w = Math.min(Math.max(Math.round(width), 64), MAX_WIDTH);
    return `${src}${src.includes("?") ? "&" : "?"}w=${w}`;
}
