// frontend/src/components/layout/Feedback/hooks/useFeedbackForm.js

import { useState } from "react";
import { API_BASE_URL } from "../../../../constants/api.constants";
import { STORAGE_KEYS } from "../../../../constants/storage.constants";
import { MAX_IMAGE_SIZE, ALLOWED_IMAGE_TYPES } from "../../../../constants/upload.constants";

const useFeedbackForm = (navigate) => {
  const [status, setStatus] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];

    if (
      selectedFile &&
      ALLOWED_IMAGE_TYPES.includes(selectedFile.type)
    ) {
      if (selectedFile.size <= MAX_IMAGE_SIZE) {
        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
        setStatus(null);
      } else {
        setStatus({
          type: "error",
          message: "Image size must be less than 5MB.",
        });
      }
    } else if (selectedFile) {
      setStatus({
        type: "error",
        message: "Please select a valid image (PNG, JPEG, or GIF).",
      });
    }
  };

  const handleRemoveImage = () => {
    setFile(null);
    setPreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const form = e.currentTarget;
    const data = new FormData(form);

    const name = (data.get("name") || "").toString().trim();
    const email = (data.get("email") || "").toString().trim();
    const message = (data.get("message") || "").toString().trim();

    if (!name || !email || !message) {
      setStatus({
        type: "error",
        message: "Please fill in all required fields.",
      });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    const formData = new FormData();
    formData.append("name", name);
    formData.append("email", email);
    formData.append("message", message);
    if (file) {
      formData.append("image", file);
    }

    // Add Authorization header if token exists
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    const headers = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/feedback`, {
        method: "POST",
        headers,
        body: formData,
      });

      if (response.ok) {
        setStatus({
          type: "success",
          message: "Feedback sent successfully!",
        });
        form.reset();
        setFile(null);
        setPreview(null);
        setTimeout(() => navigate("/"), 2000);
      } else {
        let errorMessage = "Error sending feedback.";
        try {
          const errorData = await response.json();
          if (errorData?.detail) errorMessage = errorData.detail;
        } catch {
          // ignore JSON parse errors
        }
        setStatus({ type: "error", message: errorMessage });
      }
    } catch (error) {
      setStatus({
        type: "error",
        message: "An error occurred. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    status,
    isSubmitting,
    preview,
    handleFileChange,
    handleRemoveImage,
    handleSubmit,
  };
};

export default useFeedbackForm;
