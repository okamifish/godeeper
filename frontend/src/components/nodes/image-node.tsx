"use client";

import { useEffect, useState } from "react";
import type { NodeProps } from "@xyflow/react";
import { ImageOff } from "lucide-react";
import { NodeShell } from "./node-shell";
import { useT } from "@/lib/i18n";
import { invalidateImageUrl, useResolvedImageUrl } from "@/lib/image-url-cache";
import { STORAGE_REF_PREFIX } from "@/lib/image-import";
import type { GoDeeperFlowNode } from "@/lib/types";

export function ImageNode({ id, data, selected }: NodeProps<GoDeeperFlowNode>) {
  const t = useT();
  // 签名 URL 过期时允许自动重新签名一次；仍失败则展示可执行的提示。
  const [refreshKey, setRefreshKey] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imageUrl = useResolvedImageUrl(data.thumbnailUrl, refreshKey);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [imageUrl]);

  const handleImageError = () => {
    const ref = data.thumbnailUrl;
    if (refreshKey === 0 && ref?.startsWith(STORAGE_REF_PREFIX)) {
      invalidateImageUrl(ref);
      setRefreshKey(1);
      return;
    }
    setFailed(true);
  };

  return (
    <NodeShell id={id} kind="image" selected={selected} locked={data.locked}>
      <div className="node-inner image-node-inner">
        <div className="image-node-frame">
          {imageUrl && !failed ? (
            <>
              <img
                className="image-node-img"
                src={imageUrl}
                alt={data.title || t("imageNodeKind")}
                draggable={false}
                onLoad={() => setLoaded(true)}
                onError={handleImageError}
                style={{ opacity: loaded ? 1 : 0 }}
              />
              {!loaded && <div className="image-node-loading" aria-hidden="true" />}
            </>
          ) : (
            <div className="image-node-empty">
              <ImageOff size={18} />
              <span>{failed ? t("imageLoadFailed") : t("imageEmpty")}</span>
            </div>
          )}
        </div>
        {data.title ? <div className="image-node-caption" title={data.title}>{data.title}</div> : null}
        <div className="node-footer">
          <span>{data.metaLeft}</span>
          <span>{data.metaRight}</span>
        </div>
      </div>
    </NodeShell>
  );
}
