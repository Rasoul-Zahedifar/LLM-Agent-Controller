import React from "react";
import { useState, useEffect, useCallback } from "react";
// @ts-ignore
import styles from "./UploadPopup.module.css";
import fetchInstance from "../../../../api/fetchInstance";
import { IUploadedFiles } from "./interface";

interface IUploadPopup {
    sessionId: string;
    onClose: () => void;
}

export default function UploadPopup({ 
    sessionId,
    onClose 
}: IUploadPopup) {
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploaded, setUploaded] = useState<IUploadedFiles["files"]>([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    fetchInstance<IUploadedFiles>(`/api/controller/sessions/${sessionId}/uploaded_files`, "GET")
      .then((data)=> setUploaded(data.files));
  }, [sessionId]);

  const uploadFiles = useCallback(() => {
    if (!files || files.length === 0) return;

    setLoading(true);

    const formData = new FormData();
    for (let f of files) {
      formData.append("files", f);
    }

    fetchInstance<IUploadedFiles>(`/api/controller/sessions/${sessionId}/upload_file`, "POST", formData)
      .then((data) => {
        setUploaded(data.files);
        setFiles(null);
      })
      .finally(() => setLoading(false));
  }, [files, sessionId])

  const deleteFile = useCallback((fileID: string) => {
      setDeleting(fileID);

      fetchInstance<IUploadedFiles>(`/api/controller/sessions/${sessionId}/delete_file`, "POST", { file_id: fileID })
        .then((data) => {
          setUploaded(data.files);
        })
        .finally(() => setDeleting(null));
      }, [sessionId]);

  return (
    <div className={styles.overlay}>
      <div className={styles.popup}>
        <h2>Upload PDF Files</h2>

        <input
          type="file"
          accept="application/pdf"
          multiple
          onChange={(e) => setFiles(e.target.files)}
          className={styles.fileInput}
        />

        <button onClick={uploadFiles} className={styles.uploadBtn}>
          {loading ? "Uploading..." : "Upload PDFs"}
        </button>

        <h3>Uploaded Files</h3>
          <ul className={styles.fileList}>
          {uploaded.map((f, i) => (
            <li key={i} className={styles.fileItem}>
              {f.name}
              <button
                className={styles.deleteBtn}
                onClick={() => deleteFile(f.id)}
                disabled={deleting === f.name}
              >
              {deleting === f.name ? "Deleting..." : "Delete"}
              </button>
            </li>
          ))}
        </ul>

        <button onClick={onClose} className={styles.closeBtn}>
          Close
        </button>
      </div>
    </div>
  );
}
