// frontend/src/components/controller/components/messages/Message.tsx
import React from "react";
import { MarkdownRenderer } from "../../../common/MarkdownRenderer";
import { IControllerMessage } from "../../interface";

interface IProps {
    message: IControllerMessage["message_list"][0]
    isStreaming?: boolean
}

const Message = ({message, isStreaming = false}: IProps) => {
    return (
        <div className={`controller-message ${message.role}`}>
            <span className="message-content">
                {message.role==="user" &&
                    <span>{message.content}</span>
                }
                {message.role==="assistant" && (
                    <>
                        <MarkdownRenderer content={message.content}/>
                        {isStreaming && <span className="streaming-cursor" />}
                    </>
                )}
            </span>
        </div>
    );
}

export default Message;