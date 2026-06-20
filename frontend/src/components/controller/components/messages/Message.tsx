// frontend/src/components/controller/components/messages/Message.tsx
import React from "react";
import { FiFile } from "react-icons/fi";
import { MarkdownRenderer } from "../../../common/MarkdownRenderer";
import { IControllerMessage } from "../../interface";

interface IProps {
    message: IControllerMessage["message_list"][0]
    isStreaming?: boolean
}

const getExtension = (filename: string) =>
    (filename.split(".").pop() ?? "FILE").toUpperCase();

const Message = ({message, isStreaming = false}: IProps) => {
    return (
        <div className={`controller-message ${message.role}`}>
            {message.role === "user" && message.attachments && message.attachments.length > 0 && (
                <div className="message-attachments">
                    {message.attachments.map((att) => (
                        <div key={att.id} className="message-attachment-chip">
                            <div className="attachment-file-icon">
                                <FiFile size={14} />
                            </div>
                            <div className="attachment-info">
                                <span className="attachment-name">{att.name}</span>
                                <span className="attachment-ext">{getExtension(att.name)}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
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