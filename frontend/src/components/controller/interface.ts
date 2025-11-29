export interface ISidebar {
    isSidebarOpen: boolean;
    activeSessionID: string;
    setActiveSession: (id: string) => void
}

export interface ISessionsList {
    session_titles: ISidebarData["session_titles"];
    active_session: string;
    onDeleteSession: (id: string) => void;
    onSetActiveSession: (id: string) => void;
}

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
}

export interface IControllerMessage {
    "message_list": {
        "role": "user" | "assistant";
        "content": string;
    }[]
    "results": {
        "agent": string,
        "message": string,
        "verbose": string,
        "next": string,
        "images": {
            "url": string,
        }[],
        "pdf": string,
        "user_input": string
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