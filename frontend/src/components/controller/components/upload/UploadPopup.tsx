import React from "react";
import { useState, useEffect, useCallback, useRef } from "react";
// @ts-ignore
import styles from "./UploadPopup.module.css";
import fetchInstance from "../../../../api/fetchInstance";
import { IUploadedFiles } from "./interface";
import { useActiveSessionID } from "../../useActiveSessionID";

interface IUploadPopup {
    onClose: () => void;
}

export default function UploadPopup({ 
    onClose 
}: IUploadPopup) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploaded, setUploaded] = useState<IUploadedFiles["files"]>([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {activeSessionID} = useActiveSessionID()

  useEffect(() => {
    fetchInstance<IUploadedFiles>(`/api/controller/sessions/${activeSessionID}/uploaded_files`, "GET")
      .then((data)=> setUploaded(data.files));
  }, [activeSessionID]);

  const handleFileSelect = useCallback((fileList: FileList | null) => {
    if (!fileList) return;
    // Accept PDF and image files
    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/jpg",
      "image/png",
    ];
    const validFiles = Array.from(fileList).filter(file => 
      allowedTypes.includes(file.type.toLowerCase())
    );
    setSelectedFiles(prev => [...prev, ...validFiles]);
  }, []);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files);
    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  }, [handleFileSelect]);

  const removeSelectedFile = useCallback((index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const uploadFiles = useCallback(() => {
    if (selectedFiles.length === 0) return;

    setLoading(true);

    const formData = new FormData();
    selectedFiles.forEach(f => {
      formData.append("files", f);
    });

    fetchInstance<IUploadedFiles>(`/api/controller/sessions/${activeSessionID}/upload_file`, "POST", formData)
      .then((data) => {
        setUploaded(data.files);
        setSelectedFiles([]);
      })
      .catch((error) => {
        console.error("Upload error:", error);
      })
      .finally(() => setLoading(false));
  }, [selectedFiles, activeSessionID]);

  const deleteFile = useCallback((fileID: string) => {
      setDeleting(fileID);

      fetchInstance<IUploadedFiles>(`/api/controller/sessions/${activeSessionID}/delete_file`, "POST", { file_id: fileID })
        .then((data) => {
          setUploaded(data.files);
        })
        .catch((error) => {
          console.error("Delete error:", error);
        })
        .finally(() => setDeleting(null));
      }, [activeSessionID]);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2>Upload Files</h2>
          <button className={styles.closeIconBtn} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div
          className={`${styles.dropZone} ${isDragging ? styles.dropZoneActive : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/jpg,image/png"
            multiple
            onChange={handleFileInputChange}
            className={styles.hiddenFileInput}
          />
          <div className={styles.dropZoneContent}>
            <div className={styles.dropZoneIcon}>📄</div>
            <p className={styles.dropZoneText}>
              {isDragging ? "Drop files here" : "Click to select or drag and drop PDF or image files"}
            </p>
            <p className={styles.dropZoneHint}>Multiple files supported (PDF, JPG, PNG)</p>
          </div>
        </div>

        {selectedFiles.length > 0 && (
          <div className={styles.selectedFiles}>
            <h3>Selected Files ({selectedFiles.length})</h3>
            <ul className={styles.selectedFileList}>
              {selectedFiles.map((file, index) => (
                <li key={index} className={styles.selectedFileItem}>
                  <div className={styles.fileInfo}>
                    <span className={styles.fileName}>{file.name}</span>
                    <span className={styles.fileSize}>{formatFileSize(file.size)}</span>
                  </div>
                  <button
                    className={styles.removeBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSelectedFile(index);
                    }}
                    aria-label="Remove file"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <button 
              onClick={uploadFiles} 
              className={styles.uploadBtn}
              disabled={loading || selectedFiles.length === 0}
            >
              {loading ? (
                <>
                  <span className={styles.spinner}></span>
                  Uploading...
                </>
              ) : (
                `Upload ${selectedFiles.length} File${selectedFiles.length > 1 ? "s" : ""}`
              )}
            </button>
          </div>
        )}

        {uploaded.length > 0 && (
          <>
            <h3 className={styles.uploadedHeader}>Uploaded Files ({uploaded.length})</h3>
            <ul className={styles.fileList}>
              {uploaded.map((f, i) => (
                <li key={i} className={styles.fileItem}>
                  <div className={styles.fileInfo}>
                    <span className={styles.fileName}>{f.name}</span>
                  </div>
                  <button
                    className={styles.deleteBtn}
                    onClick={() => deleteFile(f.id)}
                    disabled={deleting === f.id}
                  >
                    {deleting === f.id ? "Deleting..." : "Delete"}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <button onClick={onClose} className={styles.closeBtn}>
          Close
        </button>
      </div>
    </div>
  );
}
