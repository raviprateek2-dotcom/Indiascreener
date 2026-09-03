import sharp from "sharp";
import fs from "fs";
import path from "path";

function createSvg({ width, height, isMaskable = false, rounded = false }) {
  // For maskable icon, keep a 15% safe margin around the sphere
  const scale = isMaskable ? 0.72 : 0.86;
  const rx = rounded ? 22 : 0;
  
  return `<svg viewBox="0 0 100 100" width="${width}" height="${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="sphereCoreGlow" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95" />
      <stop offset="25%" stop-color="#06B6D4" stop-opacity="0.85" />
      <stop offset="55%" stop-color="#10B981" stop-opacity="0.75" />
      <stop offset="78%" stop-color="#F59E0B" stop-opacity="0.80" />
      <stop offset="100%" stop-color="#8B5CF6" stop-opacity="0.90" />
    </radialGradient>
    <linearGradient id="orbitalRingA" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10B981" />
      <stop offset="50%" stop-color="#06B6D4" />
      <stop offset="100%" stop-color="#F59E0B" />
    </linearGradient>
    <linearGradient id="orbitalRingB" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F59E0B" />
      <stop offset="50%" stop-color="#8B5CF6" />
      <stop offset="100%" stop-color="#6366F1" />
    </linearGradient>
    <linearGradient id="facetHighlight" x1="20%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.7" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.0" />
    </linearGradient>
    <radialGradient id="bgAmbientGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#06B6D4" stop-opacity="0.25" />
      <stop offset="45%" stop-color="#10B981" stop-opacity="0.12" />
      <stop offset="80%" stop-color="#8B5CF6" stop-opacity="0.06" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.0" />
    </radialGradient>
  </defs>

  <!-- Pitch Black OLED Background -->
  <rect width="100" height="100" rx="${rx}" fill="#000000" />
  <circle cx="50" cy="50" r="48" fill="url(#bgAmbientGlow)" />

  <g transform="translate(50, 50) scale(${scale}) translate(-50, -50)">
    <!-- Orbital Rings -->
    <ellipse cx="50" cy="50" rx="44" ry="17.5" transform="rotate(-28 50 50)" stroke="url(#orbitalRingA)" stroke-width="2.2" stroke-dasharray="5 3 2 3" opacity="0.9" />
    <ellipse cx="50" cy="50" rx="44" ry="17.5" transform="rotate(35 50 50)" stroke="url(#orbitalRingB)" stroke-width="1.8" stroke-dasharray="4 2 1 2" opacity="0.85" />

    <!-- Orbital Particles -->
    <circle cx="14" cy="34" r="2.6" fill="#06B6D4" />
    <circle cx="86" cy="66" r="2.8" fill="#F59E0B" />
    <circle cx="78" cy="28" r="2.2" fill="#10B981" />
    <circle cx="22" cy="72" r="2.4" fill="#8B5CF6" />

    <!-- Core Sphere -->
    <circle cx="50" cy="50" r="30" fill="url(#sphereCoreGlow)" stroke="rgba(255,255,255,0.45)" stroke-width="1.2" />

    <!-- Facets -->
    <path d="M 50 20 A 30 30 0 0 1 50 80 A 17 30 0 0 1 50 20" fill="rgba(6, 182, 212, 0.3)" stroke="rgba(255, 255, 255, 0.5)" stroke-width="1" />
    <path d="M 50 20 A 30 30 0 0 1 75 67 L 50 50 Z" fill="rgba(245, 158, 11, 0.4)" stroke="rgba(255, 255, 255, 0.4)" stroke-width="0.75" />
    <path d="M 50 20 A 30 30 0 0 0 25 67 L 50 50 Z" fill="rgba(16, 185, 129, 0.35)" stroke="rgba(255, 255, 255, 0.4)" stroke-width="0.75" />
    <path d="M 25 67 Q 50 80 75 67 L 50 50 Z" fill="rgba(139, 92, 246, 0.45)" stroke="rgba(255, 255, 255, 0.45)" stroke-width="0.75" />

    <!-- Center Diamond Core -->
    <polygon points="50,38 59,50 50,62 41,50" fill="#FFFFFF" opacity="0.95" />
    <polygon points="50,42 56,50 50,58 44,50" fill="url(#orbitalRingA)" opacity="0.95" />

    <!-- Specular Flare -->
    <circle cx="39" cy="35" r="4.5" fill="url(#facetHighlight)" />
    <circle cx="37" cy="33" r="2.0" fill="#FFFFFF" opacity="0.95" />
  </g>
</svg>`;
}

async function generate() {
  const iconsDir = path.resolve("public/icons");
  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }

  // 1. icon-192.png (192x192)
  const svg192 = Buffer.from(createSvg({ width: 192, height: 192 }));
  await sharp(svg192).resize(192, 192).png().toFile(path.join(iconsDir, "icon-192.png"));
  console.log("✓ Generated public/icons/icon-192.png (192x192)");

  // 2. icon-512.png (512x512)
  const svg512 = Buffer.from(createSvg({ width: 512, height: 512 }));
  await sharp(svg512).resize(512, 512).png().toFile(path.join(iconsDir, "icon-512.png"));
  console.log("✓ Generated public/icons/icon-512.png (512x512)");

  // 3. icon-maskable-512.png (512x512 with safe padding)
  const svgMaskable = Buffer.from(createSvg({ width: 512, height: 512, isMaskable: true }));
  await sharp(svgMaskable).resize(512, 512).png().toFile(path.join(iconsDir, "icon-maskable-512.png"));
  console.log("✓ Generated public/icons/icon-maskable-512.png (512x512 maskable)");

  // 4. apple-touch-icon.png (180x180)
  const svgApple = Buffer.from(createSvg({ width: 180, height: 180, rounded: false }));
  await sharp(svgApple).resize(180, 180).png().toFile(path.join(iconsDir, "apple-touch-icon.png"));
  await sharp(svgApple).resize(180, 180).png().toFile(path.resolve("public/apple-touch-icon.png"));
  console.log("✓ Generated public/apple-touch-icon.png & public/icons/apple-touch-icon.png (180x180)");

  // 5. favicon.ico / favicon-32x32.png
  const svgFavicon = Buffer.from(createSvg({ width: 32, height: 32 }));
  await sharp(svgFavicon).resize(32, 32).png().toFile(path.resolve("public/favicon-32x32.png"));
  await sharp(svgFavicon).resize(16, 16).png().toFile(path.resolve("public/favicon-16x16.png"));
  console.log("✓ Generated public/favicon-32x32.png & 16x16.png");
}

generate().catch(console.error);
