import { useEffect, useRef, useCallback } from "react";

interface CommunityGameRendererProps {
  htmlCode: string;
  onGameOver: (score: number) => void;
}

export default function CommunityGameRenderer({ htmlCode, onGameOver }: CommunityGameRendererProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleMessage = useCallback((event: MessageEvent) => {
    if (event.data?.type === "GAME_OVER" && typeof event.data.score === "number") {
      onGameOver(event.data.score);
    }
  }, [onGameOver]);

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [handleMessage]);

  // Create blob URL for the HTML
  const blobUrl = useRef<string | null>(null);

  useEffect(() => {
    if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    const blob = new Blob([htmlCode], { type: "text/html" });
    blobUrl.current = URL.createObjectURL(blob);
    if (iframeRef.current) {
      iframeRef.current.src = blobUrl.current;
    }
    return () => {
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    };
  }, [htmlCode]);

  return (
    <iframe
      ref={iframeRef}
      sandbox="allow-scripts"
      className="w-full h-full border-0 rounded-lg bg-background"
      style={{ minHeight: "400px" }}
      title="Community Game"
    />
  );
}
