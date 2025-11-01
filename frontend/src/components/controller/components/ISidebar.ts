export interface ISidebar {
    isSidebarOpen: boolean;
}

export interface ISidebarData {
    models: {
        active: boolean;
        title: string;
        value: string;
    }[];
    sessionsTitle: {
        id: string;
        title: string;
    }[];
    temperature: number;
}