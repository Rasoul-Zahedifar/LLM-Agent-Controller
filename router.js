const express = require('express');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the static directory
app.use('/static', express.static(path.join(__dirname, 'static')));

// Serve the first_page.html as the main page
app.get('/', (req, res) => {
    const firstPagePath = path.join(__dirname, 'static', 'first_page', 'first_page.html');
    
    // Read and serve the HTML file
    fs.readFile(firstPagePath, 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading first_page.html:', err);
            return res.status(500).send('Error loading page');
        }
        
        // Modify the HTML to add click handlers for all three cards
        const modifiedHTML = data.replace(
            '<div class="card flash">',
            `<div class="card flash" onclick="handleFlashCardClick()">`
        ).replace(
            '<div class="card controller">',
            `<div class="card controller" onclick="handleControllerClick()">`
        ).replace(
            '<div class="card education">',
            `<div class="card education" onclick="handleEducationClick()">`
        ).replace(
            '</body>',
            `
            <script>
                function handleControllerClick() {
                    // Show loading message
                    document.body.innerHTML = \`
                        <div style="
                            display: flex;
                            justify-content: center;
                            align-items: center;
                            height: 100vh;
                            background: #0d1b2a;
                            color: #fff;
                            font-family: 'Poppins', Arial, sans-serif;
                            flex-direction: column;
                        ">
                            <div style="
                                text-align: center;
                                padding: 40px;
                                background: linear-gradient(145deg, #457b9d, #1d4e89);
                                border-radius: 20px;
                                box-shadow: 0 8px 20px rgba(0,0,0,0.4);
                            ">
                                <h2>🚀 Starting LLM-Agent-Controller...</h2>
                                <p>Please wait while we initialize the system...</p>
                                <div style="
                                    margin-top: 20px;
                                    width: 40px;
                                    height: 40px;
                                    border: 4px solid rgba(255,255,255,0.3);
                                    border-top: 4px solid #fff;
                                    border-radius: 50%;
                                    animation: spin 1s linear infinite;
                                "></div>
                                <style>
                                    @keyframes spin {
                                        0% { transform: rotate(0deg); }
                                        100% { transform: rotate(360deg); }
                                    }
                                </style>
                            </div>
                        </div>
                    \`;
                    
                    // Redirect to the main application
                    setTimeout(() => {
                        window.location.href = '/app';
                    }, 2000);
                }
                
                function handleFlashCardClick() {
                    // Show loading message
                    document.body.innerHTML = \`
                        <div style="
                            display: flex;
                            justify-content: center;
                            align-items: center;
                            height: 100vh;
                            background: #0d1b2a;
                            color: #fff;
                            font-family: 'Poppins', Arial, sans-serif;
                            flex-direction: column;
                        ">
                            <div style="
                                text-align: center;
                                padding: 40px;
                                background: linear-gradient(145deg, #2a9d8f, #2cbd8d);
                                border-radius: 20px;
                                box-shadow: 0 8px 20px rgba(0,0,0,0.4);
                            ">
                                <h2>📚 Loading Flash Cards...</h2>
                                <p>Please wait while we load the topics...</p>
                                <div style="
                                    margin-top: 20px;
                                    width: 40px;
                                    height: 40px;
                                    border: 4px solid rgba(255,255,255,0.3);
                                    border-top: 4px solid #fff;
                                    border-radius: 50%;
                                    animation: spin 1s linear infinite;
                                "></div>
                                <style>
                                    @keyframes spin {
                                        0% { transform: rotate(0deg); }
                                        100% { transform: rotate(360deg); }
                                    }
                                </style>
                            </div>
                        </div>
                    \`;
                    
                    // Redirect to flash card topics
                    setTimeout(() => {
                        window.location.href = '/flashcard';
                    }, 1500);
                }
                
                function handleEducationClick() {
                    // Show loading message
                    document.body.innerHTML = \`
                        <div style="
                            display: flex;
                            justify-content: center;
                            align-items: center;
                            height: 100vh;
                            background: #0d1b2a;
                            color: #fff;
                            font-family: 'Poppins', Arial, sans-serif;
                            flex-direction: column;
                        ">
                            <div style="
                                text-align: center;
                                padding: 40px;
                                background: linear-gradient(145deg, #ce3743, #d88d8d);
                                border-radius: 20px;
                                box-shadow: 0 8px 20px rgba(0,0,0,0.4);
                            ">
                                <h2>🎓 Loading Education Portal...</h2>
                                <p>Please wait while we load the courses...</p>
                                <div style="
                                    margin-top: 20px;
                                    width: 40px;
                                    height: 40px;
                                    border: 4px solid rgba(255,255,255,0.3);
                                    border-top: 4px solid #fff;
                                    border-radius: 50%;
                                    animation: spin 1s linear infinite;
                                "></div>
                                <style>
                                    @keyframes spin {
                                        0% { transform: rotate(0deg); }
                                        100% { transform: rotate(360deg); }
                                    }
                                </style>
                            </div>
                        </div>
                    \`;
                    
                    // Redirect to education portal
                    setTimeout(() => {
                        window.location.href = '/education';
                    }, 1500);
                }
            </script>
            </body>`
        );
        
        res.send(modifiedHTML);
    });
});

// Route to start the main.py application (LLM-Agent-Controller)
app.get('/app', (req, res) => {
    // Check if main.py exists
    const mainPyPath = path.join(__dirname, 'main.py');
    
    if (!fs.existsSync(mainPyPath)) {
        return res.status(404).send('main.py not found');
    }
    
    // Start the Streamlit application using the agent conda environment
    const streamlitProcess = spawn('bash', ['-c', 'source ~/anaconda3/etc/profile.d/conda.sh && conda activate agent && streamlit run main.py --server.port=8501 --server.address=0.0.0.0'], {
        cwd: __dirname,
        stdio: 'pipe',
        env: { ...process.env, CONDA_DEFAULT_ENV: 'agent' }
    });
    
    // Handle process events
    streamlitProcess.on('error', (err) => {
        console.error('Error starting Streamlit:', err);
        res.status(500).send('Error starting application');
    });
    
    streamlitProcess.on('spawn', () => {
        console.log('Streamlit process started');
        // Redirect to the Streamlit app
        res.redirect('http://localhost:8501');
    });
    
    // Handle process exit
    streamlitProcess.on('exit', (code) => {
        console.log(`Streamlit process exited with code ${code}`);
    });
    
    // Store the process reference for cleanup if needed
    app.locals.streamlitProcess = streamlitProcess;
});

// Route to serve flash card topics
app.get('/flashcard', (req, res) => {
    const flashCardPath = path.join(__dirname, 'static', 'flash_card', 'topics.html');
    
    fs.readFile(flashCardPath, 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading topics.html:', err);
            return res.status(500).send('Error loading flash card topics');
        }
        res.send(data);
    });
});

// Route to serve individual flash card HTML files
app.get('/flashcard/*', (req, res) => {
    const fileName = req.params[0]; // Get the filename from the URL
    const flashCardPath = path.join(__dirname, 'static', 'flash_card', fileName);
    
    // Check if file exists
    if (!fs.existsSync(flashCardPath)) {
        return res.status(404).send('Flash card not found');
    }
    
    fs.readFile(flashCardPath, 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading flash card file:', err);
            return res.status(500).send('Error loading flash card');
        }
        res.send(data);
    });
});

// Route to serve education portal
app.get('/education', (req, res) => {
    const educationPath = path.join(__dirname, 'static', 'education', 'index.html');
    
    fs.readFile(educationPath, 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading education index.html:', err);
            return res.status(500).send('Error loading education portal');
        }
        res.send(data);
    });
});

// Route to serve individual education HTML files
app.get('/education/*', (req, res) => {
    const fileName = req.params[0]; // Get the filename from the URL
    const educationPath = path.join(__dirname, 'static', 'education', fileName);
    
    // Check if file exists
    if (!fs.existsSync(educationPath)) {
        return res.status(404).send('Education content not found');
    }
    
    fs.readFile(educationPath, 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading education file:', err);
            return res.status(500).send('Error loading education content');
        }
        res.send(data);
    });
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Router is running' });
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    if (app.locals.streamlitProcess) {
        app.locals.streamlitProcess.kill();
    }
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    if (app.locals.streamlitProcess) {
        app.locals.streamlitProcess.kill();
    }
    process.exit(0);
});

// Start the server
app.listen(PORT, () => {
    console.log(`🚀 Router server running on http://localhost:${PORT}`);
    console.log(`📄 First Page available at: http://localhost:${PORT}`);
    console.log(`🤖 LLM-Agent-Controller will be available at: http://localhost:${PORT}/app`);
    console.log(`📚 Flash Cards available at: http://localhost:${PORT}/flashcard`);
    console.log(`🎓 Education Portal available at: http://localhost:${PORT}/education`);
});

module.exports = app;
