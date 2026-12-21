"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  createOrUpdateBookingGallery,
  uploadGalleryPhotosBatch,
  saveGalleryMasterZip,
  getGalleryProofingDetails,
  deleteGalleryPhoto,
} from "@/lib/actions/gallery";
import { buildGalleryReadyWaUrl } from "@/lib/notifications/whatsapp";
import { createClient } from "@/lib/supabase/client";
import {
  UploadCloud,
  FolderPlus,
  ShieldCheck,
  Eye,
  Copy,
  Check,
  Sparkles,
  AlertCircle,
  Image as ImageIcon,
  CheckCircle2,
  Lock,
  ExternalLink,
  ChevronRight,
  Layers,
  ArrowLeft,
  FileArchive,
  Download,
  ListChecks,
  MessageCircle,
  X,
} from "lucide-react";

export default function AdminGalleryManagerClient({ 
  initialGalleries = [], 
  unassignedBookings = [] 
}) {
  const [galleries, setGalleries] = useState(initialGalleries);
  const [activeTab, setActiveTab] = useState("list"); // 'list' | 'create' | 'upload'
  const [selectedGallery, setSelectedGallery] = useState(galleries[0] || null);

  // Form states untuk buat galeri
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  // Upload states
  const [uploadFiles, setUploadFiles] = useState([]);
  const [isWatermarking, setIsWatermarking] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState("");
  const fileInputRef = useRef(null);

  // Master ZIP upload states
  const [masterZipFile, setMasterZipFile] = useState(null);
  const [isUploadingZip, setIsUploadingZip] = useState(false);
  const [zipStatusText, setZipStatusText] = useState("");
  const zipInputRef = useRef(null);

  // Copy PIN/Link feedback
  const [copiedId, setCopiedId] = useState(null);

  // Proofing viewer modal state
  const [proofingGallery, setProofingGallery] = useState(null);
  const [proofingItems, setProofingItems] = useState([]);
  const [isLoadingProofing, setIsLoadingProofing] = useState(false);

  const handleOpenProofingViewer = async (gal) => {
    setProofingGallery(gal);
    setProofingItems([]);
    setIsLoadingProofing(true);
    try {
      const res = await getGalleryProofingDetails(gal.id);
      if (res?.error) {
        toast.error(res.error);
        setProofingGallery(null);
        return;
      }
      setProofingItems(res.items || []);
    } catch {
      toast.error("Gagal memuat daftar kurasi foto.");
      setProofingGallery(null);
    } finally {
      setIsLoadingProofing(false);
    }
  };

  const handleCopyProofingList = () => {
    const lines = proofingItems.map(
      (item, idx) =>
        `${idx + 1}. ${item.media_assets?.file_name || "foto"}${
          item.customer_notes ? ` — Catatan: ${item.customer_notes}` : ""
        }`
    );
    navigator.clipboard.writeText(lines.join("\n"));
    toast.success("Daftar file pilihan klien berhasil disalin.");
  };

  const handleExportProofingCsv = () => {
    const header = ["No", "Nama File", "Catatan Retouch", "Waktu Dipilih"];
    const rows = proofingItems.map((item, idx) => [
      idx + 1,
      item.media_assets?.file_name || "",
      item.customer_notes || "",
      item.selected_at ? new Date(item.selected_at).toLocaleString("id-ID") : "",
    ]);
    const csv = [header, ...rows]
      .map((cols) =>
        cols.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `proofing-${proofingGallery?.access_slug || "galeri"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = (slug, pin, id) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const text = `Halo, galeri foto Anda dari Iluxy Creative sudah siap!\n\n🔗 Link: ${origin}/galeri/${slug}\n🔑 PIN Akses: ${pin}\n\nSilakan pilih foto favorit Anda untuk dicetak ke dalam album.`;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Helper untuk watermark foto di client-side menggunakan HTML5 Canvas
  const processWatermark = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");

          // Skala proporsional maksimal 1920px untuk galeri preview
          let width = img.width;
          let height = img.height;
          const maxDim = 1920;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;

          // Gambar foto asli
          ctx.drawImage(img, 0, 0, width, height);

          // Watermark diagonal repetitif halus
          ctx.save();
          ctx.rotate((-25 * Math.PI) / 180);
          ctx.font = `600 ${Math.max(24, Math.round(width * 0.035))}px sans-serif`;
          ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
          ctx.textAlign = "center";
          
          const stepX = width * 0.45;
          const stepY = height * 0.35;
          for (let x = -width; x < width * 2; x += stepX) {
            for (let y = -height; y < height * 2; y += stepY) {
              ctx.fillText("ILUXY CREATIVE", x, y);
            }
          }
          ctx.restore();

          // Watermark logo badge di pojok kanan bawah
          ctx.save();
          const badgeWidth = Math.round(width * 0.28);
          const badgeHeight = Math.round(height * 0.06);
          const badgeX = width - badgeWidth - 24;
          const badgeY = height - badgeHeight - 24;

          ctx.fillStyle = "rgba(10, 10, 14, 0.75)";
          ctx.beginPath();
          ctx.roundRect(badgeX, badgeY, badgeWidth, badgeHeight, 10);
          ctx.fill();

          ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = "#F59E0B";
          ctx.font = `bold ${Math.max(12, Math.round(badgeHeight * 0.45))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("ILUXY CREATIVE PADANG", badgeX + badgeWidth / 2, badgeY + badgeHeight / 2);
          ctx.restore();

          // Export watermarked JPEG sebagai Blob untuk langsung diunggah ke Supabase Storage
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(null);
                return;
              }
              resolve({
                fileName: file.name,
                blob,
                width,
                height,
              });
            },
            "image/jpeg",
            0.82
          );
        };
        img.onerror = () => resolve(null);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  };

  const getSafeExtension = (file) => {
    const typeMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
    if (typeMap[file.type]) return typeMap[file.type];
    const parts = String(file.name || "").split(".");
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : "jpg";
    return ["jpg", "jpeg", "png", "webp"].includes(ext) ? (ext === "jpeg" ? "jpg" : ext) : "jpg";
  };

  const sanitizeBaseName = (name) =>
    String(name || "photo")
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "photo";

  const handleStartMassUpload = async () => {
    if (!selectedGallery) {
      toast.error("Silakan pilih galeri sesi terlebih dahulu.");
      return;
    }
    if (uploadFiles.length === 0) {
      toast.error("Pilih minimal satu foto untuk diunggah.");
      return;
    }

    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    for (const file of uploadFiles) {
      if (!allowedTypes.has(file.type)) {
        toast.error(`Format berkas "${file.name}" tidak didukung (hanya JPG, PNG, WebP).`);
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        toast.error(`Ukuran "${file.name}" melebihi batas maksimal 15 MB per foto.`);
        return;
      }
    }

    const supabase = createClient();
    setIsWatermarking(true);
    setUploadProgress(0);
    setUploadStatusText("Memulai watermark & upload ke Supabase Storage...");

    try {
      const processedMetadata = [];
      const batchStamp = Date.now();
      const folder = sanitizeBaseName(selectedGallery.access_slug || selectedGallery.id);

      for (let i = 0; i < uploadFiles.length; i++) {
        const file = uploadFiles[i];
        setUploadStatusText(`Watermark & upload foto ${i + 1} dari ${uploadFiles.length}...`);

        const result = await processWatermark(file);
        if (!result?.blob) {
          throw new Error(`Gagal merender watermark untuk "${file.name}".`);
        }

        const safeBase = `${batchStamp}-${i + 1}-${sanitizeBaseName(file.name)}`;
        const origExt = getSafeExtension(file);
        const wmPath = `${folder}/${safeBase}-wm.jpg`;
        const origPath = `${folder}/${safeBase}.${origExt}`;

        // 1. Upload preview ber-watermark ke bucket publik 'gallery-watermarked'
        const { error: wmUploadErr } = await supabase.storage
          .from("gallery-watermarked")
          .upload(wmPath, result.blob, {
            contentType: "image/jpeg",
            upsert: false,
          });

        if (wmUploadErr) {
          throw new Error(
            `Gagal upload watermark "${file.name}" ke bucket gallery-watermarked: ${wmUploadErr.message}`
          );
        }

        // 2. Upload foto asli resolusi penuh ke bucket privat 'gallery-originals'
        const { error: origUploadErr } = await supabase.storage
          .from("gallery-originals")
          .upload(origPath, file, {
            contentType: file.type,
            upsert: false,
          });

        if (origUploadErr) {
          await supabase.storage.from("gallery-watermarked").remove([wmPath]);
          throw new Error(
            `Gagal upload original "${file.name}" ke bucket gallery-originals: ${origUploadErr.message}`
          );
        }

        const { data: wmPublic } = supabase.storage
          .from("gallery-watermarked")
          .getPublicUrl(wmPath);

        processedMetadata.push({
          fileName: file.name,
          watermarkUrl: wmPublic.publicUrl,
          originalUrl: origPath,
          thumbnailUrl: wmPublic.publicUrl,
          fileSizeBytes: file.size,
          width: result.width,
          height: result.height,
        });

        setUploadProgress(Math.round(((i + 1) / uploadFiles.length) * 85));
      }

      setUploadStatusText("Menyimpan metadata foto ke database galeri privat...");
      const res = await uploadGalleryPhotosBatch(selectedGallery.id, processedMetadata);

      if (res.error) {
        toast.error("Gagal menyimpan metadata foto: " + res.error);
        setIsWatermarking(false);
        return;
      }

      setUploadProgress(100);
      setUploadStatusText("Selesai! Galeri berhasil dipublikasikan.");
      toast.success(`Sukses! ${processedMetadata.length} foto berhasil diunggah ke Storage.`);

      setUploadFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setActiveTab("list");
      window.location.reload();
    } catch (err) {
      console.error(err);
      toast.error(err?.message || "Terjadi kesalahan saat memproses dan mengunggah foto.");
    } finally {
      setIsWatermarking(false);
    }
  };

  const handleUploadMasterZip = async () => {
    if (!selectedGallery) {
      toast.error("Silakan pilih galeri sesi terlebih dahulu.");
      return;
    }
    if (!masterZipFile) {
      toast.error("Pilih file arsip .zip terlebih dahulu.");
      return;
    }
    if (!masterZipFile.name.toLowerCase().endsWith(".zip")) {
      toast.error("Format arsip wajib berupa file .zip.");
      return;
    }

    const supabase = createClient();
    setIsUploadingZip(true);
    setZipStatusText("Mengunggah arsip Master ZIP ke bucket privat...");

    try {
      const folder = sanitizeBaseName(selectedGallery.access_slug || selectedGallery.id);
      const zipPath = `${folder}/master-${Date.now()}.zip`;

      const { error: zipErr } = await supabase.storage
        .from("master-zips")
        .upload(zipPath, masterZipFile, {
          contentType: "application/zip",
          upsert: false,
        });

      if (zipErr) {
        throw new Error(`Gagal mengunggah ke bucket master-zips: ${zipErr.message}`);
      }

      setZipStatusText("Menyimpan referensi Master ZIP ke database...");
      const res = await saveGalleryMasterZip(selectedGallery.id, zipPath);
      if (res?.error) {
        await supabase.storage.from("master-zips").remove([zipPath]);
        toast.error(res.error);
        return;
      }

      setGalleries((prev) =>
        prev.map((g) =>
          g.id === selectedGallery.id ? { ...g, master_zip_path: zipPath } : g
        )
      );
      setSelectedGallery((prev) =>
        prev ? { ...prev, master_zip_path: zipPath } : prev
      );
      setMasterZipFile(null);
      if (zipInputRef.current) zipInputRef.current.value = "";
      setZipStatusText("");
      toast.success(res.message);
    } catch (err) {
      console.error(err);
      toast.error(err?.message || "Gagal mengunggah arsip Master ZIP.");
      setZipStatusText("");
    } finally {
      setIsUploadingZip(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12">
      {/* Header Admin */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 font-semibold mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Panel Utama</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Manajemen Private Gallery & Mass Watermark
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Konfigurasi PIN 6-digit, upload massal resolusi tinggi, dan burning watermark studio.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center p-1 rounded-2xl bg-neutral-900 border border-white/10 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab("list")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "list"
                ? "bg-amber-500 text-neutral-950 shadow-md"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Daftar Galeri ({galleries.length})
          </button>
          <button
            onClick={() => setActiveTab("create")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === "create"
                ? "bg-amber-500 text-neutral-950 shadow-md"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Buat Galeri Baru</span>
          </button>
          {selectedGallery && (
            <button
              onClick={() => setActiveTab("upload")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === "upload"
                  ? "bg-amber-500 text-neutral-950 shadow-md"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Mass Upload</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: DAFTAR GALERI */}
      {activeTab === "list" && (
        <div className="space-y-6">
          {galleries.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-neutral-900/40 border border-white/5">
              <UploadCloud className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-white mb-1">Belum Ada Galeri Klien</h3>
              <p className="text-xs text-neutral-400 max-w-md mx-auto mb-6">
                Buat galeri pertama untuk sesi pemotretan yang telah dikonfirmasi dan unggah foto preview ber-watermark.
              </p>
              <button
                onClick={() => setActiveTab("create")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Buat Galeri Baru</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {galleries.map((gal) => {
                const totalPhotos = gal.media_assets?.length || 0;
                const totalSelected = gal.proofing_selections?.length || 0;
                const invoice = Array.isArray(gal.bookings?.invoices)
                  ? gal.bookings.invoices[0]
                  : gal.bookings?.invoices;
                const isPaid = invoice?.status === "PAID";

                return (
                  <div
                    key={gal.id}
                    className="p-5 rounded-3xl bg-neutral-900/60 border border-white/10 hover:border-amber-500/30 transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <span
                          className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${
                            gal.status === "PUBLISHED"
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                              : gal.status === "PROOFING_SUBMITTED"
                              ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                              : "bg-neutral-800 text-neutral-400 border border-white/5"
                          }`}
                        >
                          {gal.status === "PROOFING_SUBMITTED" ? "Kurasi Dikirim" : gal.status}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              gal.master_zip_path
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                : "bg-neutral-800 text-neutral-500"
                            }`}
                          >
                            {gal.master_zip_path ? "ZIP Siap" : "ZIP Kosong"}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              isPaid
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : "bg-neutral-800 text-neutral-400"
                            }`}
                          >
                            {isPaid ? "Lunas" : "Belum Lunas"}
                          </span>
                        </div>
                      </div>

                      {/* Title & Info */}
                      <h3 className="text-base font-bold text-white mb-1 line-clamp-1">
                        {gal.title}
                      </h3>
                      <p className="text-xs text-neutral-400 mb-3">
                        {gal.bookings?.customers?.users?.full_name || "Klien Iluxy"} • {gal.bookings?.packages?.name || "Paket Foto"}
                      </p>

                      {/* Stat Tiles */}
                      <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-neutral-950/60 border border-white/5 mb-4 text-center">
                        <div>
                          <div className="text-sm font-black text-amber-400">{totalPhotos}</div>
                          <div className="text-[10px] text-neutral-500 uppercase tracking-wider">Total Foto</div>
                        </div>
                        <div>
                          <div className="text-sm font-black text-emerald-400">
                            {totalSelected} / {gal.max_selection_quota}
                          </div>
                          <div className="text-[10px] text-neutral-500 uppercase tracking-wider">Dipilih Klien</div>
                        </div>
                      </div>

                      {/* PIN & Slug Credentials */}
                      <div className="p-3 rounded-xl bg-neutral-800/40 border border-white/5 space-y-1.5 text-xs text-neutral-300 mb-4">
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-400">Slug:</span>
                          <span className="font-mono text-amber-300 font-semibold">/galeri/{gal.access_slug}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-400">PIN 6-Digit:</span>
                          <span className="font-mono font-black text-white tracking-widest">
                            {String(gal.access_pin_hash || "").startsWith("scrypt:")
                              ? "Terenkripsi (scrypt)"
                              : gal.access_pin_hash}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="space-y-2 pt-2 border-t border-white/5">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => handleCopyLink(gal.access_slug, gal.access_pin_hash, gal.id)}
                          className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copiedId === gal.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">Tersalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>

                        <Link
                          href={`/galeri/${gal.access_slug}`}
                          target="_blank"
                          className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka Galeri</span>
                        </Link>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenProofingViewer(gal)}
                          className="px-3 py-2 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-500/20 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ListChecks className="w-3.5 h-3.5" />
                          <span>Hasil Kurasi</span>
                        </button>

                        {(() => {
                          const waUrl = buildGalleryReadyWaUrl({
                            phone: gal.bookings?.customers?.users?.phone_number,
                            clientName: gal.bookings?.customers?.users?.full_name,
                            galleryTitle: gal.title,
                            slug: gal.access_slug,
                            pin: gal.access_pin_hash,
                            origin:
                              typeof window !== "undefined" ? window.location.origin : "",
                          });
                          return waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-emerald-400 flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Kirim WA</span>
                            </a>
                          ) : (
                            <span className="px-3 py-2 rounded-xl bg-neutral-900 text-xs text-neutral-500 flex items-center justify-center">
                              No. WA Kosong
                            </span>
                          );
                        })()}
                      </div>

                      <button
                        onClick={() => {
                          setSelectedGallery(gal);
                          setActiveTab("upload");
                        }}
                        className="w-full px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-amber-500/10"
                      >
                        <UploadCloud className="w-4 h-4" />
                        <span>Mass Upload & Watermark Foto</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BUAT GALERI BARU */}
      {activeTab === "create" && (
        <div className="max-w-xl mx-auto p-6 sm:p-8 rounded-3xl bg-neutral-900/80 border border-white/10 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 font-bold">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Buat Galeri Klien Baru</h2>
              <p className="text-xs text-neutral-400">Hubungkan pesanan sesi foto dengan gerbang private gallery.</p>
            </div>
          </div>

          {formError && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2 mb-6">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setIsSubmitting(true);
              setFormError("");

              const formData = new FormData(e.currentTarget);
              const res = await createOrUpdateBookingGallery(formData);

              if (res.error) {
                setFormError(res.error);
                setIsSubmitting(false);
                return;
              }

              toast.success("Galeri sukses dibuat! Anda kini dapat mengunggah foto.");
              setIsSubmitting(false);
              window.location.reload();
            }}
            className="space-y-4"
          >
            {/* Booking Selector */}
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Pilih Sesi Pemotretan Terkonfirmasi
              </label>
              {unassignedBookings.length === 0 ? (
                <div className="p-3 rounded-xl bg-neutral-800/40 border border-white/5 text-xs text-neutral-400">
                  Semua sesi pemotretan aktif telah memiliki galeri, atau belum ada booking terkonfirmasi baru.
                </div>
              ) : (
                <select
                  name="bookingId"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400"
                >
                  <option value="">-- Pilih Booking Sesi Foto --</option>
                  {unassignedBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.booking_code} — {b.customers?.users?.full_name} ({b.packages?.name})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Judul Galeri
              </label>
              <input
                type="text"
                name="title"
                required
                placeholder="Contoh: The Wedding of Andi & Siti"
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs focus:outline-none focus:border-amber-400 placeholder:text-neutral-600"
              />
            </div>

            {/* Slug */}
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                Slug URL Galeri (Unik)
              </label>
              <div className="flex items-center rounded-xl bg-neutral-950 border border-white/10 overflow-hidden text-xs">
                <span className="px-3 text-neutral-500 font-mono">/galeri/</span>
                <input
                  type="text"
                  name="accessSlug"
                  required
                  placeholder="andi-siti-wedding"
                  className="w-full py-2.5 pr-3 bg-transparent text-white focus:outline-none placeholder:text-neutral-600 font-mono"
                />
              </div>
            </div>

            {/* PIN 6-Digit */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  PIN Akses 6-Digit
                </label>
                <input
                  type="text"
                  name="pin"
                  maxLength={6}
                  required
                  defaultValue="728491"
                  placeholder="6 Digit PIN"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs font-mono tracking-widest text-center focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Kuota Cetak Album (Foto)
                </label>
                <input
                  type="number"
                  name="maxQuota"
                  defaultValue={20}
                  min={1}
                  max={100}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-950 border border-white/10 text-white text-xs text-center focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="pt-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("list")}
                className="px-4 py-2.5 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold hover:bg-neutral-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting || unassignedBookings.length === 0}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs disabled:opacity-50 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan & Buat Galeri"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: MASS UPLOAD & AUTO WATERMARK ENGINE */}
      {activeTab === "upload" && selectedGallery && (
        <div className="p-6 sm:p-8 rounded-3xl bg-neutral-900/80 border border-white/10 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-white/10">
            <div>
              <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                Studio Watermark Engine
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-white mt-1">
                Upload Foto: {selectedGallery.title}
              </h2>
              <p className="text-xs text-neutral-400">
                Sistem akan secara otomatis me-render watermark resmi Iluxy Creative Padang ke dalam setiap foto sebelum disimpan.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab("list")}
                className="px-3 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs font-semibold hover:bg-neutral-700"
              >
                Tutup Upload
              </button>
            </div>
          </div>

          {/* Dropzone Multi-Upload */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="p-8 sm:p-12 text-center rounded-2xl border-2 border-dashed border-amber-500/40 bg-neutral-950/40 hover:bg-neutral-950/80 transition-all cursor-pointer group mb-6"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                if (e.target.files) {
                  setUploadFiles(Array.from(e.target.files));
                }
              }}
              className="hidden"
            />

            <UploadCloud className="w-12 h-12 text-amber-400 mx-auto mb-3 group-hover:scale-110 transition-transform" />
            <h4 className="text-sm font-bold text-white mb-1">
              Klik atau Seret Puluhan / Ratusan Foto ke Sini
            </h4>
            <p className="text-xs text-neutral-400 max-w-sm mx-auto">
              Mendukung file JPG, PNG, dan WebP. Watermark resolusi tinggi akan dibakar otomatis secara instan di peramban.
            </p>

            {uploadFiles.length > 0 && (
              <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500 text-neutral-950 text-xs font-black">
                <Check className="w-3.5 h-3.5" />
                <span>{uploadFiles.length} Foto Dipilih Siap Diunggah</span>
              </div>
            )}
          </div>

          {/* Progress Bar Saat Memproses */}
          {isWatermarking && (
            <div className="p-5 rounded-2xl bg-neutral-950 border border-amber-500/30 mb-6 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-amber-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>{uploadStatusText}</span>
                </span>
                <span className="text-white font-mono">{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Button */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-500">
              * Watermark tidak merusak file asli yang disimpan terpisah untuk Master ZIP.
            </span>

            <button
              onClick={handleStartMassUpload}
              disabled={isWatermarking || uploadFiles.length === 0}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-neutral-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-amber-500/20"
            >
              <Sparkles className="w-4 h-4" />
              <span>Proses Auto-Watermark & Terbitkan</span>
            </button>
          </div>

          {/* PANEL UPLOAD ARSIP MASTER ZIP ASLI */}
          <div className="mt-8 pt-6 border-t border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileArchive className="w-4 h-4 text-amber-400" />
                  <span>Arsip Master ZIP Resolusi Penuh</span>
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Unggah file <code className="text-neutral-300">.zip</code> asli ke bucket privat <code className="text-neutral-300">master-zips</code> (tersedia untuk klien hanya setelah invoice lunas).
                </p>
              </div>

              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full self-start sm:self-auto ${
                  selectedGallery.master_zip_path
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "bg-neutral-800 text-neutral-400 border border-white/10"
                }`}
              >
                {selectedGallery.master_zip_path ? "ZIP Sudah Tersedia" : "Belum Diunggah"}
              </span>
            </div>

            {selectedGallery.master_zip_path && (
              <div className="px-3.5 py-2 rounded-xl bg-neutral-950/70 border border-white/10 text-[11px] font-mono text-neutral-300 truncate">
                Path aktif: {selectedGallery.master_zip_path}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                onChange={(e) => setMasterZipFile(e.target.files?.[0] || null)}
                className="flex-1 text-xs text-neutral-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-neutral-800 file:text-neutral-200 hover:file:bg-neutral-700 cursor-pointer"
              />

              <button
                type="button"
                onClick={handleUploadMasterZip}
                disabled={isUploadingZip || !masterZipFile}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-neutral-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <FileArchive className="w-4 h-4" />
                <span>{isUploadingZip ? "Mengunggah..." : "Upload Master ZIP"}</span>
              </button>
            </div>

            {zipStatusText && (
              <p className="text-xs text-amber-400">{zipStatusText}</p>
            )}
            <p className="text-[11px] text-neutral-500">
              * Catatan: batas ukuran unggahan standar pada Supabase Free tier adalah 50 MB per file. Untuk album besar, kompres arsip terlebih dahulu atau tingkatkan batas di pengaturan Storage Supabase.
            </p>
          </div>
        </div>
      )}

      {/* MODAL HASIL KURASI PROOFING & EXPORT CSV */}
      {proofingGallery && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setProofingGallery(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-neutral-900 border border-white/10 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Hasil Kurasi Foto: {proofingGallery.title}
                </h3>
                <p className="text-xs text-neutral-400">
                  Total terpilih: {proofingItems.length} / {proofingGallery.max_selection_quota} foto
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofingGallery(null)}
                className="p-1.5 rounded-lg bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isLoadingProofing ? (
              <p className="py-8 text-center text-xs text-neutral-400">Memuat daftar kurasi...</p>
            ) : proofingItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-500">
                Belum ada foto yang dipilih oleh klien pada galeri ini.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyProofingList}
                    className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-neutral-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Daftar File</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportProofingCsv}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-bold text-neutral-950 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <div className="divide-y divide-white/5 rounded-2xl border border-white/10 bg-neutral-950/60">
                  {proofingItems.map((item, idx) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-amber-300 truncate">
                          {idx + 1}. {item.media_assets?.file_name || "foto"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-neutral-400">
                          {item.customer_notes ? `Retouch: ${item.customer_notes}` : "Tanpa catatan khusus"}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] text-neutral-500">
                        {item.selected_at
                          ? new Date(item.selected_at).toLocaleDateString("id-ID")
                          : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
