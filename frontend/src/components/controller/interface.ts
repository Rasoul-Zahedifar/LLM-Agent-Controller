// frontend/src/components/controller/interface.ts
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
        attachments?: { name: string; id: string }[];
    }[]
    results?: Array<{
        message: string;
        images: Array<{ url: string }>;
    }>;
    step_side?: Array<{
        step_idx: number;
        total_steps: number;
        title: string;
        feedback_md?: string;
        explainer_md?: string;
        question?: string;
    }>;
}