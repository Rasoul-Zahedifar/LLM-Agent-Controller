// frontend/src/components/controller/components/upload/interface.ts
export interface IUploadedFile {
    name: string;
    url: string;
    id: string;
    pending?: boolean;
}

export interface IUploadedFiles {
    files: IUploadedFile[];
}