# 1. Base image with Python 3.11
FROM python:3.11-slim

# 2. Install system dependencies
RUN apt-get update && apt-get install -y \
    pandoc \
    texlive-xetex \
    poppler-utils \
    && apt-get clean

# 3. Set working directory
WORKDIR /app

# 4. Copy all files to container
COPY . /app

# 5. Install Python dependencies
RUN pip install --upgrade pip
RUN pip install -r requirements.txt

# 6. Expose Streamlit default port
EXPOSE 8501

# 7. Start the Streamlit app
#CMD ["streamlit", "run", "main.py", "--server.port=8501", "--server.address=0.0.0.0"]
CMD ["streamlit", "run", "main.py", "--server.port=8501", "--server.address=0.0.0.0", "--server.runOnSave=true"]


