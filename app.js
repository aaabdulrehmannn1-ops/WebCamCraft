// ===========================
// WebCamRecorder - Main Application
// ===========================

// Application State
const appState = {
    mediaStream: null,
    mediaRecorder: null,
    recordedChunks: [],
    isRecording: false,
};

// DOM Elements
const elements = {
    previewVideo: document.getElementById('previewVideo'),
    startCameraBtn: document.getElementById('startCameraBtn'),
    startRecordingBtn: document.getElementById('startRecordingBtn'),
    stopRecordingBtn: document.getElementById('stopRecordingBtn'),
    playbackVideo: document.getElementById('playbackVideo'),
    downloadLink: document.getElementById('downloadLink'),
    newRecordingBtn: document.getElementById('newRecordingBtn'),
    playbackSection: document.getElementById('playbackSection'),
    statusText: document.getElementById('statusText'),
    errorContainer: document.getElementById('errorContainer'),
    errorText: document.getElementById('errorText'),
    videoOverlay: document.getElementById('videoOverlay'),
};

// ===========================
// Error Handling
// ===========================

/**
 * Display an error message to the user
 * @param {string} message - The error message to display
 */
function showError(message) {
    console.error('Error:', message);
    elements.errorText.textContent = message;
    elements.errorContainer.style.display = 'flex';
    
    // Auto-hide error after 5 seconds
    setTimeout(() => {
        elements.errorContainer.style.display = 'none';
    }, 5000);
}

/**
 * Update the status text to provide user feedback
 * @param {string} message - The status message
 * @param {boolean} isRecording - Whether recording is active
 */
function updateStatus(message, isRecording = false) {
    elements.statusText.textContent = message;
    if (isRecording) {
        elements.statusText.classList.add('recording');
    } else {
        elements.statusText.classList.remove('recording');
    }
}

// ===========================
// Camera & MediaStream Functions
// ===========================

/**
 * Request camera access and bind stream to preview video
 */
async function startCamera() {
    try {
        // Check browser support
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error(
                'Your browser does not support the MediaRecorder API. ' +
                'Please use Chrome, Firefox, Edge, or Safari.'
            );
        }

        console.log('Requesting camera and microphone access...');
        
        // Request user permission for video and audio
        appState.mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: true
        });

        console.log('✓ Camera and microphone access granted');
        console.log('Media stream tracks:', appState.mediaStream.getTracks());

        // Bind the stream to the preview video element
        elements.previewVideo.srcObject = appState.mediaStream;
        
        // Hide overlay when camera is active
        elements.videoOverlay.classList.add('hidden');

        // Update button states
        elements.startCameraBtn.disabled = true;
        elements.startCameraBtn.textContent = '✓ Camera Active';
        elements.startRecordingBtn.disabled = false;

        updateStatus('Camera ready - click "Start Recording" to begin');

    } catch (error) {
        handleCameraError(error);
    }
}

/**
 * Handle camera permission and initialization errors
 * @param {Error} error - The error from getUserMedia
 */
function handleCameraError(error) {
    console.error('Camera Error:', error);

    let errorMessage = 'An error occurred while accessing the camera.';

    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage =
            'Camera access was denied. Please check your browser settings or grant permission to this site.';
    } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage = 'No camera device was found. Please check your hardware connections.';
    } else if (error.name === 'NotSupportedError') {
        errorMessage =
            'Your browser does not support the required camera features. Please use a modern browser.';
    } else if (error.message.includes('MediaRecorder API')) {
        errorMessage = error.message;
    }

    showError(errorMessage);
    updateStatus('Camera access failed');
}

// ===========================
// Recording Functions
// ===========================

/**
 * Initialize and start the MediaRecorder
 */
function startRecording() {
    try {
        if (!appState.mediaStream) {
            throw new Error('Media stream is not available');
        }

        // Check if browser supports MediaRecorder
        if (!window.MediaRecorder) {
            throw new Error(
                'Your browser does not support the MediaRecorder API. ' +
                'Please use Chrome, Firefox, Edge, or Safari.'
            );
        }

        // Clear previous chunks
        appState.recordedChunks = [];

        // Create MediaRecorder with supported MIME type
        let mimeType = 'video/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = 'video/webm;codecs=vp9';
            if (!MediaRecorder.isTypeSupported(mimeType)) {
                mimeType = 'video/webm;codecs=vp8';
                if (!MediaRecorder.isTypeSupported(mimeType)) {
                    mimeType = 'video/mp4';
                }
            }
        }

        console.log(`Using MIME type: ${mimeType}`);

        appState.mediaRecorder = new MediaRecorder(appState.mediaStream, {
            mimeType: mimeType
        });

        console.log('✓ MediaRecorder successfully created');
        console.log('MediaRecorder state:', appState.mediaRecorder.state);

        // Event: Handle data chunks as they are available
        appState.mediaRecorder.ondataavailable = (event) => {
            console.log('Data chunk received:', event.data.size, 'bytes');
            if (event.data.size > 0) {
                appState.recordedChunks.push(event.data);
            }
        };

        // Event: Handle stop - compile chunks and create playback
        appState.mediaRecorder.onstop = () => {
            console.log('✓ Recording stopped');
            console.log('Total chunks collected:', appState.recordedChunks.length);

            handleRecordingStop();
        };

        // Event: Handle errors during recording
        appState.mediaRecorder.onerror = (event) => {
            console.error('MediaRecorder error:', event.error);
            showError(`Recording error: ${event.error}`);
        };

        // Start recording
        appState.mediaRecorder.start();
        appState.isRecording = true;

        console.log('✓ Recording started');

        // Update button states
        elements.startRecordingBtn.disabled = true;
        elements.stopRecordingBtn.disabled = false;

        updateStatus('Recording in progress...', true);

    } catch (error) {
        console.error('Failed to start recording:', error);
        showError(`Failed to start recording: ${error.message}`);
        updateStatus('Recording failed');
    }
}

/**
 * Stop the current recording session
 */
function stopRecording() {
    if (!appState.mediaRecorder) {
        showError('No active recording to stop');
        return;
    }

    console.log('Stopping MediaRecorder...');
    console.log('MediaRecorder state:', appState.mediaRecorder.state);

    // Stop the recorder (this triggers the onstop event)
    appState.mediaRecorder.stop();
    appState.isRecording = false;

    // Update button states
    elements.startRecordingBtn.disabled = true;
    elements.stopRecordingBtn.disabled = true;

    updateStatus('Compiling recording...');
}

/**
 * Handle the end of recording - convert chunks to blob and set up playback
 */
function handleRecordingStop() {
    // Compile all chunks into a single Blob
    const blob = new Blob(appState.recordedChunks, { type: appState.mediaRecorder.mimeType });

    console.log('✓ Blob created');
    console.log('Blob size:', blob.size, 'bytes');
    console.log('Blob MIME type:', blob.type);

    // Generate a local URL for the blob
    const videoUrl = URL.createObjectURL(blob);

    console.log('✓ Object URL created:', videoUrl);

    // Set up playback video
    elements.playbackVideo.src = videoUrl;

    // Set up download link
    elements.downloadLink.href = videoUrl;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    elements.downloadLink.download = `recording-${timestamp}.webm`;

    // Show playback section
    elements.playbackSection.style.display = 'block';

    updateStatus('Recording completed successfully!');
    console.log('✓ Recording ready for playback and download');
}

/**
 * Reset to allow a new recording
 */
function newRecording() {
    // Clear the playback video
    elements.playbackVideo.src = '';
    elements.playbackSection.style.display = 'none';

    // Clear recorded chunks
    appState.recordedChunks = [];

    // Reset button states
    elements.startRecordingBtn.disabled = false;
    elements.stopRecordingBtn.disabled = true;

    updateStatus('Ready to record - click "Start Recording"');

    console.log('✓ Reset for new recording');
}

// ===========================
// Cleanup & Stream Management
// ===========================

/**
 * Stop the camera stream and disable recording capabilities
 */
function stopCamera() {
    if (appState.mediaStream) {
        // Stop all tracks (audio and video)
        appState.mediaStream.getTracks().forEach((track) => {
            track.stop();
            console.log(`✓ Stopped ${track.kind} track`);
        });
        appState.mediaStream = null;
    }

    // Clear video preview
    elements.previewVideo.srcObject = null;
    elements.videoOverlay.classList.remove('hidden');

    // Reset states
    appState.isRecording = false;
    appState.mediaRecorder = null;
    appState.recordedChunks = [];

    // Reset button states
    elements.startCameraBtn.disabled = false;
    elements.startCameraBtn.textContent = '📷 Start Camera';
    elements.startRecordingBtn.disabled = true;
    elements.stopRecordingBtn.disabled = true;

    updateStatus('Ready to start');

    console.log('✓ Camera stopped and cleaned up');
}

/**
 * Clean up resources when user leaves the page
 */
window.addEventListener('beforeunload', () => {
    stopCamera();
});

// ===========================
// Event Listeners
// ===========================

elements.startCameraBtn.addEventListener('click', startCamera);
elements.startRecordingBtn.addEventListener('click', startRecording);
elements.stopRecordingBtn.addEventListener('click', stopRecording);
elements.newRecordingBtn.addEventListener('click', newRecording);

// ===========================
// Initialization
// ===========================

console.log('✓ WebCamRecorder initialized');
console.log('Browser Support:');
console.log('  - getUserMedia:', !!navigator.mediaDevices?.getUserMedia);
console.log('  - MediaRecorder:', !!window.MediaRecorder);
console.log('  - Blob:', !!window.Blob);
console.log('  - URL.createObjectURL:', !!window.URL?.createObjectURL);

// Display initial status
updateStatus('Ready to start');
