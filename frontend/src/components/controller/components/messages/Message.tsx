import { IControllerMessage } from "../../interface";

interface IProps {
    message: IControllerMessage["message_list"][0]
}

const Message = ({message}: IProps) => {
    return (
        <div className={`controller-message ${message.role}`}>
            <span className="message-icon">{message.role === 'user' ? '🧑' : '🤖'}</span>
            <span className="message-content">
                {message.content.split("\n").map((line, i) => (
                    i==0 ? <span key={i}>{line}</span> : <p key={i}>{line}</p>
                ))}
            </span>
        </div>
    );
}

export default Message;