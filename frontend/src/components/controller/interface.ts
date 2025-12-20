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
    "message_list": {
        "role": "user" | "assistant";
        "content": string;
    }[]
    "results": {
        "message": string,
        "images": {
            "url": string,
        }[],
        "pdf": string,
    }[]
    "step_side": {
        "role": string,
        "state": string,
        "step_idx": number,
        "total_steps": number,
        "title": string,
        "explainer_md": string,
        "question": string,
        "assessment": string,
        "feedback_md": string,
        "hint_md": string
    }[]
}