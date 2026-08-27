import { ImageResponse } from "next/og";
import { AppIconMark } from "@/lib/app-icon-mark";

export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType: "image/png" },
    { id: "512", size: { width: 512, height: 512 }, contentType: "image/png" },
  ];
}

export default function Icon({ id }: { id: string }) {
  const dim = id === "512" ? 512 : 192;
  return new ImageResponse(<AppIconMark size={dim} />, {
    width: dim,
    height: dim,
  });
}
