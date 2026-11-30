"use client";

import React, { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AiAPI } from "@/lib/api";
import { Sparkles, UploadCloud, Image as ImageIcon, Loader2, CheckCircle2, AlertTriangle, X, Trash2, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AiTallyImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  workflowType?: "RAW_LOG" | "SAWN_TIMBER";
  onDataParsed: (parsedRows: any[]) => void;
}

export function AiTallyImportModal({
  isOpen,
  onClose,
  workflowType = "RAW_LOG",
  onDataParsed,
}: AiTallyImportModalProps) {
  const { toast } = useToast();
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [parsedPreview, setParsedPreview] = useState<any[] | null>(null);
  const [rekapDoc, setRekapDoc] = useState<{ totalPcs?: number; totalVolume?: number } | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<"cm" | "mm" | "m">("cm");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clean preview URL when unmounted or changed
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Handle global paste event (e.g. user copied an image directly from WhatsApp / Snipping tool)
  useEffect(() => {
    if (!isOpen) return;

    const handleWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image") !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            handleFileSelected(file);
            toast({
              title: "Gambar Terdeteksi",
              description: "Foto dari clipboard WhatsApp berhasil dimuat!",
            });
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [isOpen, toast]);

  const handleFileSelected = (file: File) => {
    setErrorMsg(null);
    setParsedPreview(null);
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      handleFileSelected(file);
    }
  };

  const handleAnalyzeWithAi = async () => {
    if (!selectedFile) return;

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await AiAPI.parseTallyDocument(selectedFile, workflowType);
      if (res && res.items && Array.isArray(res.items) && res.items.length > 0) {
        // Detect initial unit if length is already small (< 50) e.g. in meters
        if (workflowType === "RAW_LOG" && res.items[0]?.length && Number(res.items[0].length) <= 20) {
          setSelectedUnit("m");
        } else {
          setSelectedUnit("cm");
        }
        setParsedPreview(res.items);
        if (res.rekap) {
          setRekapDoc(res.rekap);
        }
        toast({
          title: "Berhasil Membaca Dokumen!",
          description: `AI berhasil membaca ${res.items.length} baris data kayu via Vision. Silakan tinjau sebelum disimpan.`,
        });
      } else {
        throw new Error("AI tidak menemukan baris data kayu yang valid pada dokumen ini.");
      }
    } catch (err: any) {
      console.error("AI Parse Error:", err);
      let msg = err.response?.data?.message || err.message || "";
      if (err.code === "ECONNABORTED" || msg.includes("timeout")) {
        msg = "Proses membaca foto memakan waktu terlalu lama. Pastikan koneksi internet stabil dan coba kembali dengan resolusi foto yang jelas.";
      } else if (!msg || msg.includes("Network Error") || msg.includes("500")) {
        msg = "Data tidak bisa dibaca oleh AI. Pastikan foto tabel kayu/nota tegak lurus, tulisan angka jelas, dan tidak buram.";
      }
      setErrorMsg(msg);
      toast({
        title: "Data Tidak Bisa Dibaca AI",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCellChange = (index: number, field: string, value: any) => {
    if (!parsedPreview) return;
    const updated = [...parsedPreview];
    const item = {
      ...updated[index],
      [field]: value,
    };

    // Auto-update calculated volume when user edits dimensions
    if (workflowType === "RAW_LOG") {
      const len = Number(item.length) || 0;
      const d1 = Number(item.d1) || 0;
      const d2 = Number(item.d2) || d1;
      const rt = Number(item.rt) || (d1 && d2 ? Math.round(((d1 + d2) / 2) * 10) / 10 : d1);
      const lenM = len > 50 ? len / 100 : len;
      item.volume = Number(((0.7854 * Math.pow(rt / 100, 2) * lenM)).toFixed(4));
    } else {
      const t = Number(item.thickness) || 0;
      const w = Number(item.width) || 0;
      const l = Number(item.length) || 0;
      const pcs = Number(item.pcs) || 1;
      item.volume = Number(((t * w * l * pcs) / 1000000).toFixed(4));
    }

    updated[index] = item;
    setParsedPreview(updated);
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    field: string
  ) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      const nextRow = rowIndex + 1;
      if (parsedPreview && nextRow < parsedPreview.length) {
        const nextEl = document.getElementById(`modal-cell-${field}-${nextRow}`) as HTMLInputElement | null;
        if (nextEl) {
          nextEl.focus();
          nextEl.select();
        }
      } else if (e.key === "Enter") {
        handleAddRow();
        setTimeout(() => {
          const nextEl = document.getElementById(`modal-cell-${field}-${nextRow}`) as HTMLInputElement | null;
          if (nextEl) {
            nextEl.focus();
            nextEl.select();
          }
        }, 60);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prevRow = rowIndex - 1;
      if (prevRow >= 0) {
        const prevEl = document.getElementById(`modal-cell-${field}-${prevRow}`) as HTMLInputElement | null;
        if (prevEl) {
          prevEl.focus();
          prevEl.select();
        }
      }
    }
  };

  const handleUnitChange = (newUnit: "cm" | "mm" | "m") => {
    if (newUnit === selectedUnit || !parsedPreview) {
      setSelectedUnit(newUnit);
      return;
    }

    // Convert length between units
    const updated = parsedPreview.map((item) => {
      let len = Number(item.length) || 0;
      if (workflowType === "RAW_LOG") {
        if (selectedUnit === "cm" && newUnit === "m") {
          len = Number((len / 100).toFixed(2));
        } else if (selectedUnit === "m" && newUnit === "cm") {
          len = Math.round(len * 100);
        } else if (selectedUnit === "cm" && newUnit === "mm") {
          len = Math.round(len * 10);
        } else if (selectedUnit === "mm" && newUnit === "cm") {
          len = Number((len / 10).toFixed(1));
        } else if (selectedUnit === "m" && newUnit === "mm") {
          len = Math.round(len * 1000);
        } else if (selectedUnit === "mm" && newUnit === "m") {
          len = Number((len / 1000).toFixed(3));
        }
        return { ...item, length: len };
      } else {
        let t = Number(item.thickness) || 0;
        let w = Number(item.width) || 0;
        if (selectedUnit === "cm" && newUnit === "mm") {
          t = Math.round(t * 10);
          w = Math.round(w * 10);
          len = Math.round(len * 10);
        } else if (selectedUnit === "mm" && newUnit === "cm") {
          t = Number((t / 10).toFixed(1));
          w = Number((w / 10).toFixed(1));
          len = Number((len / 10).toFixed(1));
        } else if (selectedUnit === "cm" && newUnit === "m") {
          t = Number((t / 100).toFixed(3));
          w = Number((w / 100).toFixed(3));
          len = Number((len / 100).toFixed(2));
        } else if (selectedUnit === "m" && newUnit === "cm") {
          t = Math.round(t * 100);
          w = Math.round(w * 100);
          len = Math.round(len * 100);
        }
        return { ...item, thickness: t, width: w, length: len };
      }
    });

    setSelectedUnit(newUnit);
    setParsedPreview(updated);
  };

  const handleDeleteRow = (index: number) => {
    if (!parsedPreview) return;
    const updated = parsedPreview.filter((_, i) => i !== index);
    setParsedPreview(updated);
  };

  const handleAddRow = () => {
    if (!parsedPreview) return;
    if (workflowType === "RAW_LOG") {
      setParsedPreview([
        ...parsedPreview,
        {
          logNumber: `LOG-${parsedPreview.length + 1}`,
          species: "MERBAU",
          length: selectedUnit === "m" ? 4 : 400,
          d1: 30,
          d2: 30,
          rt: 30,
          pcs: 1,
        },
      ]);
    } else {
      setParsedPreview([
        ...parsedPreview,
        {
          species: "MERANTI",
          grade: "A",
          thickness: 4,
          width: 20,
          length: 400,
          pcs: 1,
        },
      ]);
    }
  };

  const handleApplyToTable = () => {
    if (!parsedPreview || parsedPreview.length === 0) return;
    // Format numeric values cleanly
    const cleanedRows = parsedPreview.map((row) => {
      if (workflowType === "RAW_LOG") {
        const d1 = Number(row.d1) || 0;
        const d2 = Number(row.d2) || d1;
        const rt = Number(row.rt) || (d1 && d2 ? Math.round(((d1 + d2) / 2) * 10) / 10 : d1);
        return {
          ...row,
          length: Number(row.length) || 0,
          d1,
          d2,
          rt,
          pcs: 1,
        };
      } else {
        return {
          ...row,
          thickness: Number(row.thickness) || 0,
          width: Number(row.width) || 0,
          length: Number(row.length) || 0,
          pcs: Number(row.pcs) || 1,
        };
      }
    });

    onDataParsed(cleanedRows);
    handleResetModal();
    onClose();
  };

  const handleResetModal = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setParsedPreview(null);
    setRekapDoc(null);
    setErrorMsg(null);
    setIsLoading(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) { handleResetModal(); onClose(); } }}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="border-b pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                <span>AI Auto-Fill: Input Data Massal by Foto / Dokumen</span>
                <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/30">
                  {workflowType === "RAW_LOG" ? "🪵 Raw Log (DUKB)" : "🌲 Sawn Timber"}
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                Drag & drop foto dari supplier, pilih file dokumen, atau langsung tekan <strong>Ctrl + V</strong> (Paste) dari WhatsApp.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {errorMsg && (
            <Alert variant="destructive" className="border-red-500/50 bg-red-50 dark:bg-red-950/30 text-xs">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="whitespace-pre-line font-medium">{errorMsg}</AlertDescription>
            </Alert>
          )}

          {/* DROPZONE AREA */}
          {!previewUrl ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                isDragging
                  ? "border-primary bg-primary/5 scale-[0.99]"
                  : "border-muted-foreground/30 hover:border-primary/60 hover:bg-muted/40"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf,text/csv,text/plain"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleFileSelected(e.target.files[0]);
                  }
                }}
              />
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-3">
                <UploadCloud className="w-7 h-7" />
              </div>
              <p className="font-semibold text-sm text-foreground">
                Drag & drop foto / file tally di sini, atau <span className="text-primary underline">pilih file</span>
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Mendukung foto nota, daftar fisik log dari WhatsApp, atau dokumen rekap supplier.
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs font-mono bg-muted/60 px-3 py-1.5 rounded-full text-muted-foreground border">
                <span>💡 Tip: Bisa langsung tekan <strong>Ctrl + V</strong> untuk paste foto dari WhatsApp</span>
              </div>
            </div>
          ) : (
            /* PREVIEW OF UPLOADED IMAGE */
            <div className="border rounded-xl p-3 bg-muted/20 space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold truncate max-w-xs">{selectedFile?.name || "Foto dari Clipboard"}</span>
                  <span className="text-[11px] text-muted-foreground">({selectedFile ? `${Math.round(selectedFile.size / 1024)} KB` : ""})</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetModal}
                  disabled={isLoading}
                  className="h-7 text-xs text-muted-foreground hover:text-destructive"
                >
                  <X className="w-3.5 h-3.5 mr-1" /> Ganti Foto
                </Button>
              </div>

              {selectedFile?.type.startsWith("image/") && (
                <div className="relative max-h-52 overflow-hidden rounded-lg bg-black/5 flex items-center justify-center border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Preview Dokumen" className="max-h-52 object-contain" />
                </div>
              )}

              {/* ACTION BUTTON TO RUN OCR + AI */}
              {!parsedPreview && (
                <Button
                  type="button"
                  onClick={handleAnalyzeWithAi}
                  disabled={isLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-2 h-10 shadow-sm"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sedang Membaca & Mengekstrak Tabel Kayu dengan AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Mulai Baca Data Kayu dengan AI</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          )}

          {/* PARSED DATA EDITABLE PREVIEW TABLE */}
          {parsedPreview && (
            <div className="border rounded-xl overflow-hidden shadow-sm bg-card space-y-3 p-3 border-emerald-500/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Hasil Ekstraksi AI: {parsedPreview.length} Baris Kayu</span>
                  <span className="text-[11px] font-normal text-muted-foreground ml-1">
                    (💡 Tekan <strong>Enter</strong> untuk langsung lompat ke baris bawah)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {/* Satuan Selector */}
                  <div className="flex items-center gap-1 bg-muted px-2 py-0.5 rounded text-xs">
                    <span className="text-muted-foreground">Satuan:</span>
                    <button
                      type="button"
                      onClick={() => handleUnitChange("cm")}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${selectedUnit === "cm" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      cm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUnitChange("mm")}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${selectedUnit === "mm" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      mm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUnitChange("m")}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${selectedUnit === "m" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      m
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddRow}
                    className="h-7 text-xs border-dashed gap-1 text-primary hover:bg-primary/5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Baris
                  </Button>
                </div>
              </div>

              {/* Rekapitulasi Match Summary Bar */}
              {rekapDoc && (
                <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 px-3 py-2 rounded-lg text-xs">
                  <span className="text-blue-800 dark:text-blue-300 font-medium">
                    📌 <strong>Tercetak di Rekap Nota:</strong> {(rekapDoc as any).totalLogs ?? rekapDoc.totalPcs ?? parsedPreview.length} {workflowType === "RAW_LOG" ? "Batang" : "Pcs"} | {rekapDoc.totalVolume ?? "-"} m³
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    Terekstrak: {workflowType === "RAW_LOG" ? parsedPreview.length : parsedPreview.reduce((s, it) => s + (Number(it.pcs) || 1), 0)} {workflowType === "RAW_LOG" ? "Batang" : "Pcs"} |{" "}
                    {parsedPreview.reduce((s, it) => s + (Number(it.volume) || 0), 0).toFixed(4)} m³
                  </span>
                </div>
              )}

              <div className="max-h-72 overflow-y-auto border rounded-lg shadow-inner">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/80 sticky top-0 border-b z-10">
                    <tr>
                      <th className="p-2 w-8 text-center">No</th>
                      {workflowType === "RAW_LOG" ? (
                        <>
                          <th className="p-2 min-w-[100px]">No Log</th>
                          <th className="p-2 min-w-[120px]">Spesies</th>
                          <th className="p-2 w-20 text-right">P ({selectedUnit})</th>
                          <th className="p-2 w-20 text-right">D1 (cm)</th>
                          <th className="p-2 w-20 text-right">D2 (cm)</th>
                          <th className="p-2 w-20 text-right">RT (cm)</th>
                          <th className="p-2 w-10 text-center">Aksi</th>
                        </>
                      ) : (
                        <>
                          <th className="p-2 min-w-[120px]">Spesies</th>
                          <th className="p-2 w-20">Grade</th>
                          <th className="p-2 w-20 text-right">T (cm)</th>
                          <th className="p-2 w-20 text-right">L (cm)</th>
                          <th className="p-2 w-20 text-right">P (cm)</th>
                          <th className="p-2 w-20 text-right">Pcs</th>
                          <th className="p-2 w-10 text-center">Aksi</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {parsedPreview.map((row, idx) => (
                      <tr key={idx} className="hover:bg-muted/30">
                        <td className="p-2 text-center text-muted-foreground font-mono">{idx + 1}</td>
                        {workflowType === "RAW_LOG" ? (
                          <>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-logNumber-${idx}`}
                                value={row.logNumber || ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "logNumber")}
                                onChange={(e) => handleCellChange(idx, "logNumber", e.target.value)}
                                className="h-7 text-xs font-mono font-medium"
                                placeholder={`LOG-${idx + 1}`}
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-species-${idx}`}
                                value={row.species || ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "species")}
                                onChange={(e) => handleCellChange(idx, "species", e.target.value.toUpperCase())}
                                className="h-7 text-xs uppercase"
                                placeholder="MERBAU"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-length-${idx}`}
                                type="number"
                                step="any"
                                value={row.length ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "length")}
                                onChange={(e) => handleCellChange(idx, "length", e.target.value)}
                                className="h-7 text-xs text-right"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-d1-${idx}`}
                                type="number"
                                step="any"
                                value={row.d1 ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "d1")}
                                onChange={(e) => handleCellChange(idx, "d1", e.target.value)}
                                className="h-7 text-xs text-right"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-d2-${idx}`}
                                type="number"
                                step="any"
                                value={row.d2 ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "d2")}
                                onChange={(e) => handleCellChange(idx, "d2", e.target.value)}
                                className="h-7 text-xs text-right"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-rt-${idx}`}
                                type="number"
                                step="any"
                                value={row.rt ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "rt")}
                                onChange={(e) => handleCellChange(idx, "rt", e.target.value)}
                                className="h-7 text-xs text-right"
                              />
                            </td>
                            <td className="p-1 text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteRow(idx)}
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                title="Hapus baris ini"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-species-${idx}`}
                                value={row.species || ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "species")}
                                onChange={(e) => handleCellChange(idx, "species", e.target.value.toUpperCase())}
                                className="h-7 text-xs uppercase"
                                placeholder="MERANTI"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-grade-${idx}`}
                                value={row.grade || ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "grade")}
                                onChange={(e) => handleCellChange(idx, "grade", e.target.value.toUpperCase())}
                                className="h-7 text-xs uppercase"
                                placeholder="A"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-thickness-${idx}`}
                                type="number"
                                step="any"
                                value={row.thickness ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "thickness")}
                                onChange={(e) => handleCellChange(idx, "thickness", e.target.value)}
                                className="h-7 text-xs text-right font-medium"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-width-${idx}`}
                                type="number"
                                step="any"
                                value={row.width ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "width")}
                                onChange={(e) => handleCellChange(idx, "width", e.target.value)}
                                className="h-7 text-xs text-right font-medium"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-length-${idx}`}
                                type="number"
                                step="any"
                                value={row.length ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "length")}
                                onChange={(e) => handleCellChange(idx, "length", e.target.value)}
                                className="h-7 text-xs text-right font-medium"
                              />
                            </td>
                            <td className="p-1">
                              <Input
                                id={`modal-cell-pcs-${idx}`}
                                type="number"
                                step="any"
                                value={row.pcs ?? ""}
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "pcs")}
                                onChange={(e) => handleCellChange(idx, "pcs", e.target.value)}
                                className="h-7 text-xs text-right font-bold text-emerald-600 dark:text-emerald-400"
                              />
                            </td>
                                className="h-7 text-xs text-right font-bold text-emerald-600 dark:text-emerald-400"
                              />
                            </td>
                            <td className="p-1 text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteRow(idx)}
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                title="Hapus baris ini"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t pt-3 flex sm:justify-between items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => { handleResetModal(); onClose(); }}>
            Batal
          </Button>
          {parsedPreview && (
            <Button
              type="button"
              onClick={handleApplyToTable}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4"
            >
              Masukkan ke Tabel ({parsedPreview.length} Baris)
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
