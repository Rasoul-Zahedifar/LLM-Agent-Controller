// frontend/src/components/controller/components/messages/Message.tsx
import React from "react";
import { MarkdownRenderer } from "../../../common/MarkdownRenderer";
import { IControllerMessage } from "../../interface";

interface IProps {
    message: IControllerMessage["message_list"][0]
}

const Message = ({message}: IProps) => {
    return (
        <div className={`controller-message ${message.role}`}>
            <span className="message-content">
                {message.role==="user" &&
                    <span>{message.content}</span>
                }
                {message.role==="assistant" &&
                    <MarkdownRenderer content={message.content}/>
                }
            </span>
        </div>
    );
}

export default Message;