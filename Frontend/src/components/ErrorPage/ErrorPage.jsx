
import { useNavigate } from "react-router-dom";
import "./ErrorPage.css";

function ErrorPage() {
  const navigate = useNavigate();

  const handleRetry = () => {
    // Navigate back to the main application
    navigate("/", { replace: true });
  };

  return (
    <div className="error-page">
      <div className="error-container">
        <div className="error-illustration">
          <span>!</span>
        </div>

        <p className="error-code">503</p>

        <h1>Server Unavailable</h1>

        <p className="error-message">
          Our server is currently unavailable.
          Please try again in a few moments.
        </p>

        <button
          className="error-retry-btn"
          onClick={handleRetry}
        >
          Try Again
        </button>

        <p className="error-footer">
          SigmaGPT · AI-powered conversations
        </p>
      </div>
    </div>
  );
}

export default ErrorPage;
