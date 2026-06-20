import { useCallback, useEffect, useState } from "react";
import fetchInstance from "../../../../api/fetchInstance";
import { IUploadedFile, IUploadedFiles } from "./interface";

export function useUploadedFiles(activeSessionID: string) {
    // The /uploaded_files endpoint only ever returns files that are staged for
    // the next message (sent files are drained on send), so every returned file
    // is "pending".
    const [files, setFiles] = useState<IUploadedFile[]>([]);

    const refresh = useCallback(() => {
        if (!activeSessionID) {
            setFiles([]);
            return Promise.resolve();
        }
        return fetchInstance<IUploadedFiles>(
            `/api/controller/sessions/${activeSessionID}/uploaded_files`,
            "GET"
        )
            .then((data) => setFiles(data.files))
            .catch(() => setFiles([]));
    }, [activeSessionID]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    const removeFile = useCallback((fileId: string) => {
        if (!activeSessionID) return Promise.resolve();
        return fetchInstance<IUploadedFiles>(
            `/api/controller/sessions/${activeSessionID}/delete_file`,
            "POST",
            { file_id: fileId }
        )
            .then((data) => setFiles(data.files))
            .catch((e) => console.error("[Controller] remove file error:", e));
    }, [activeSessionID]);

    return { files, refresh, removeFile };
}
