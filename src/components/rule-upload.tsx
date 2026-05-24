"use client";

import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { UploadStatus } from "@/lib/types";

export function RuleUpload() {
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>({
    status: "idle",
    fileName: "",
    message: "支持 PDF、TXT、MD 格式",
  });
  const [uploadedFiles, setUploadedFiles] = useState<
    { name: string; time: string }[]
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = useCallback(async (file: File) => {
    setUploadStatus({
      status: "uploading",
      fileName: file.name,
      message: "正在上传...",
    });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok || result.error) {
        setUploadStatus({
          status: "error",
          fileName: file.name,
          message: result.error || "上传失败",
        });
        return;
      }

      setUploadStatus({
        status: "ready",
        fileName: file.name,
        message: result.message || "上传成功",
      });

      setUploadedFiles((prev) => [
        ...prev,
        {
          name: file.name,
          time: new Date().toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch (error) {
      setUploadStatus({
        status: "error",
        fileName: file.name,
        message: error instanceof Error ? error.message : "上传失败",
      });
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) handleUpload(file);
    },
    [handleUpload]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleUpload(file);
      // Reset input so the same file can be re-uploaded
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [handleUpload]
  );

  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-sm">
      <div className="px-4 py-3 border-b border-border/40">
        <h2 className="text-lg font-semibold text-foreground">规则上传</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          上传桌游规则书，AI 将基于内容回答问题
        </p>
      </div>

      <div className="p-4 space-y-3">
        {/* Drop zone */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => fileInputRef.current?.click()}
          className={`
            border-2 border-dashed rounded-lg p-6 text-center cursor-pointer
            transition-all duration-200
            ${
              uploadStatus.status === "uploading"
                ? "border-primary/50 bg-primary/5"
                : uploadStatus.status === "ready"
                  ? "border-primary/30 bg-primary/5"
                  : uploadStatus.status === "error"
                    ? "border-destructive/30 bg-destructive/5"
                    : "border-border hover:border-primary/40 hover:bg-muted/30"
            }
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md"
            onChange={handleFileChange}
            className="hidden"
          />

          {uploadStatus.status === "uploading" ? (
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">
                正在上传 {uploadStatus.fileName}...
              </div>
              <Progress value={66} className="h-1.5" />
            </div>
          ) : uploadStatus.status === "ready" ? (
            <div className="space-y-1">
              <div className="text-2xl">✓</div>
              <div className="text-sm font-medium text-primary">
                {uploadStatus.fileName}
              </div>
              <div className="text-xs text-muted-foreground">
                {uploadStatus.message}
              </div>
            </div>
          ) : uploadStatus.status === "error" ? (
            <div className="space-y-1">
              <div className="text-2xl">✗</div>
              <div className="text-sm text-destructive">
                {uploadStatus.message}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="text-2xl text-muted-foreground/60">📄</div>
              <div className="text-sm text-muted-foreground">
                拖拽文件到此处，或点击选择
              </div>
              <div className="text-xs text-muted-foreground/60">
                {uploadStatus.message}
              </div>
            </div>
          )}
        </div>

        {/* Uploaded files list */}
        {uploadedFiles.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">
              已上传文件
            </div>
            {uploadedFiles.map((file, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-xs bg-muted/40 rounded-md px-2.5 py-1.5"
              >
                <span className="truncate text-foreground">{file.name}</span>
                <span className="text-muted-foreground shrink-0 ml-2">
                  {file.time}
                </span>
              </div>
            ))}
          </div>
        )}

        {uploadedFiles.length === 0 && (
          <p className="text-xs text-muted-foreground/60 text-center">
            尚未上传规则书，AI 将基于通用桌游知识回答
          </p>
        )}
      </div>
    </Card>
  );
}
