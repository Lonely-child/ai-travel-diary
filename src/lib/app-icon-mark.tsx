/** 供 next/og 生成 PNG 图标（PWA / iOS 主屏幕）。 */
export function AppIconMark({ size }: { size: number }) {
  const pinW = Math.round(size * 0.42);
  const pinH = Math.round(size * 0.5);
  const hole = Math.round(size * 0.14);
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: pinW,
          height: pinH,
          background: "#ffffff",
          borderRadius: `${Math.round(pinW / 2)}px ${Math.round(pinW / 2)}px 8px ${Math.round(pinW / 2)}px`,
          transform: "rotate(45deg)",
        }}
      >
        <div
          style={{
            width: hole,
            height: hole,
            borderRadius: hole,
            background: "#6366f1",
            transform: "rotate(-45deg)",
          }}
        />
      </div>
    </div>
  );
}
