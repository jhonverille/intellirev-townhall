/** @type {import('next').NextConfig} */
const nextConfig = {
  // The app never uses next/image. Turning the optimizer off shrinks the attack
  // surface of /_next/image, which has open advisories on Next 14.x.
  images: { unoptimized: true },
};

export default nextConfig;
