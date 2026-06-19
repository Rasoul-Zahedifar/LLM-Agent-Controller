// frontend/src/components/layout/Home/carouselLayout.js

export const CAROUSEL_DURATION_MS = 720;

export const DEFAULT_CAROUSEL_LAYOUT = {
  spreadX: 195,
  centerZ: 82,
  sideZ: -120,
  backZ: -230,
  maxRotate: 14,
  minScale: 0.94,
  backScale: 0.8,
  centerY: "-56%",
  sideY: "-48%",
};

export function readCarouselLayout(containerEl) {
  if (!containerEl) return DEFAULT_CAROUSEL_LAYOUT;

  const styles = getComputedStyle(containerEl);
  const num = (name, fallback) => {
    const raw = styles.getPropertyValue(name).trim();
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return {
    spreadX: num("--carousel-spread-x", DEFAULT_CAROUSEL_LAYOUT.spreadX),
    centerZ: num("--carousel-center-z", DEFAULT_CAROUSEL_LAYOUT.centerZ),
    sideZ: num("--carousel-side-z", DEFAULT_CAROUSEL_LAYOUT.sideZ),
    backZ: num("--carousel-back-z", DEFAULT_CAROUSEL_LAYOUT.backZ),
    maxRotate: num("--carousel-max-rotate", DEFAULT_CAROUSEL_LAYOUT.maxRotate),
    minScale: num("--carousel-min-scale", DEFAULT_CAROUSEL_LAYOUT.minScale),
    backScale: num("--carousel-back-scale", DEFAULT_CAROUSEL_LAYOUT.backScale),
    centerY: styles.getPropertyValue("--carousel-center-y").trim() || DEFAULT_CAROUSEL_LAYOUT.centerY,
    sideY: styles.getPropertyValue("--carousel-side-y").trim() || DEFAULT_CAROUSEL_LAYOUT.sideY,
  };
}

/** Keep offsets on the shortest arc around a 3-card ring. */
export function wrapOffset(offset, total) {
  let wrapped = offset;
  const half = total / 2;

  while (wrapped > half) wrapped -= total;
  while (wrapped < -half) wrapped += total;

  return wrapped;
}

function interpolateAngle(fromOffset, toOffset, direction, progress) {
  const fromAngle = fromOffset * 90;
  const toAngle = toOffset * 90;
  const linearDelta = toOffset - fromOffset;

  // Wrap-around moves travel through the back semicircle, not across the front.
  if (Math.abs(linearDelta) >= 2 - 0.001) {
    return direction > 0
      ? fromAngle - 180 * progress
      : fromAngle + 180 * progress;
  }

  return fromAngle + (toAngle - fromAngle) * progress;
}

export function getCardAngle(cardIndex, activeIndex, total, direction = 0, progress = null) {
  const settledOffset = wrapOffset(cardIndex - activeIndex, total);

  if (progress === null || direction === 0) {
    return settledOffset * 90;
  }

  const targetOffset = wrapOffset(cardIndex - (activeIndex + direction), total);
  return interpolateAngle(settledOffset, targetOffset, direction, progress);
}

/** Settled slot offset for click targeting (-1 left, 0 center, 1 right). */
export function getCardOffset(cardIndex, activeIndex, total) {
  return wrapOffset(cardIndex - activeIndex, total);
}

export function angleToStyle(angleDeg, layout = DEFAULT_CAROUSEL_LAYOUT) {
  const rad = (angleDeg * Math.PI) / 180;
  const frontness = Math.cos(rad);

  const x = Math.sin(rad) * layout.spreadX;

  let z;
  if (frontness >= 0) {
    z = layout.centerZ + (layout.sideZ - layout.centerZ) * (1 - frontness);
  } else {
    z = layout.sideZ + (layout.backZ - layout.sideZ) * -frontness;
  }

  // Tie tilt to horizontal slot (sin), not raw angle — avoids a snap at -270° vs +90°.
  const rotateY = -Math.sin(rad) * layout.maxRotate;

  let scale;
  if (frontness >= 0) {
    scale = 1 - (1 - layout.minScale) * (1 - frontness);
  } else {
    scale = layout.minScale + (layout.backScale - layout.minScale) * -frontness;
  }

  const centerY = parseFloat(layout.centerY);
  const sideY = parseFloat(layout.sideY);
  const yPercent = sideY + (centerY - sideY) * Math.max(0, frontness);

  const isActive = Math.abs(angleDeg) < 34;
  const zIndex = Math.max(1, Math.round((frontness + 1) * 3.5));
  const opacity = frontness < -0.45 ? 0.68 + (frontness + 1) * 0.32 : 1;

  return {
    "--card-x": `${x}px`,
    "--card-y-base": `${yPercent}%`,
    "--card-z-base": `${z}px`,
    "--card-rotate": `${rotateY}deg`,
    "--card-scale-base": scale,
    "--card-opacity": opacity,
    zIndex: isActive ? 4 : zIndex,
    isActive,
  };
}

export function getCardStyle(
  cardIndex,
  activeIndex,
  total,
  direction = 0,
  progress = null,
  layout = DEFAULT_CAROUSEL_LAYOUT
) {
  const angle = getCardAngle(cardIndex, activeIndex, total, direction, progress);
  return angleToStyle(angle, layout);
}

/** Material-style decelerate curve (similar to Android motion). */
export function easeCarousel(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}
