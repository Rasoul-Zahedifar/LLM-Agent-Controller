// frontend/src/components/controller/components/upload/interface.ts
export interface IUploadedFiles {
    files: {
        name: string;
        url: string;
        id: string;
    }[]
}