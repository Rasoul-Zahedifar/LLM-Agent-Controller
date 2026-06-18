import { FiFileText, FiImage } from "react-icons/fi";

export function getFileIcon(name: string) {
    const lower = name.toLowerCase();
    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".png")) {
        return FiImage;
    }
    return FiFileText;
}
