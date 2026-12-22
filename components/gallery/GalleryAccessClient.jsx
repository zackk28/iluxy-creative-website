"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import PinGateModal from "./PinGateModal";
import GalleryMasonryView from "./GalleryMasonryView";

export default function GalleryAccessClient({
  gallery,
  mediaAssets = [],
  initialSelections = [],
  isPreUnlocked = false,
  isAdminReadOnly = false,
}) {
  const router = useRouter();
  const [isUnlocked, setIsUnlocked] = useState(isPreUnlocked);
  const [assets, setAssets] = useState(mediaAssets);
  const [selections, setSelections] = useState(initialSelections);

  if (!isUnlocked) {
    return (
      <PinGateModal
        slug={gallery.access_slug}
        galleryTitle={gallery.title}
        onUnlock={(unlockedData) => {
          if (unlockedData?.mediaAssets) {
            setAssets(unlockedData.mediaAssets);
          }
          if (unlockedData?.selections) {
            setSelections(unlockedData.selections);
          }
          setIsUnlocked(true);
          router.refresh();
        }}
      />
    );
  }

  return (
    <GalleryMasonryView
      gallery={gallery}
      mediaAssets={assets}
      initialSelections={selections}
      isAdminReadOnly={isAdminReadOnly}
    />
  );
}
