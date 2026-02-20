export interface ISidebarData {
    models: {
        list: {
            title: string;
            value: string;
        }[];
        active_model: string;
    };
    session_titles: {
        id: string;
        title: string;
    }[];
    temperature: number;
    answering_mode: string;
}

export interface IPreferences {
    llm_type: string;
    llm_temperature: number;
    answering_mode: string;
}

export interface IControllerMessage {
    answering_mode?: string;
    learning_graph?: {
        nodes: {
            id: string
            title: string
            description: string
            why_required_for_next: string
            prerequisites: string[]
        }[];
        edges: {
            source: string
            target: string
        }[]
    }
    message_list: {
        role: "user" | "assistant";
        content: string;
    }[]
}