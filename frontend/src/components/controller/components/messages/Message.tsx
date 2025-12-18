import { IControllerMessage } from "../../interface";
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import "katex/dist/katex.min.css";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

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
                    <Markdown 
                        remarkPlugins={[remarkGfm, remarkMath]}
                        rehypePlugins={[rehypeKatex]}>
                            {message.content}
                    </Markdown>
                }
            </span>
        </div>
    );
}

export default Message;