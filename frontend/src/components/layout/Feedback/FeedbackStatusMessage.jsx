// frontend/src/components/layout/Feedback/FeedbackStatusMessage.jsx

const FeedbackStatusMessage = ({ status }) => {
    if (!status) return null;
  
    return (
      <div className={`status-message ${status.type}`}>
        {status.message}
      </div>
    );
  };
  
  export default FeedbackStatusMessage;
  